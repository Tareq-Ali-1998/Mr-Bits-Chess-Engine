"""Independently build/check Episode 03 legal positions and native evidence.

--prepare writes native input. --build incorporates a completed native report.
The default verifies the retained fixture. No engine source is modified.
"""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import sys

import chess
from verify_episode02_fixtures import source_tables, expected_snapshot, digest

LAB=Path(__file__).resolve().parents[1]
ROOT=LAB.parent
KERNEL=ROOT/'lichess-bot-master/engines/Kernel.cpp'
LEGAL=ROOT/'lichess-bot-master/engines/Kernels/V7 Position.hpp'
INPUT=LAB/'research/episode03_native_input.json'
NATIVE=LAB/'research/episode03_native_trace.json'
FIXTURE=LAB/'story/episode03_fixtures.json'

def encode(uci,tag=0):
    a,z=uci[:2],uci[2:4];sr,sc,dr,dc=8-int(a[1]),ord(a[0])-97,8-int(z[1]),ord(z[0])-97
    n=sr|(sc<<3)|(dr<<6)|(dc<<9)|(tag<<12)
    return {'uci':uci,'from':a,'to':z,'tag':tag,'value':n,'hex':f'0x{n:04X}',
            'sourceRow':sr,'sourceCol':sc,'destinationRow':dr,'destinationCol':dc,
            'sourceBit':sr*8+sc,'destinationBit':dr*8+dc,'bits':f'{n:016b}'}

def native_expected(b,counts,tables):
    s=expected_snapshot(b,counts,tables)
    return {**s,'fen':b.fen(en_passant='fen'),'placement':b.board_fen(),'whiteToMove':b.turn}

def position(history=(),fen=None,counts=None):
    b=chess.Board(fen) if fen else chess.Board();c=dict(counts or {})
    if not fen:
        for u in history:
            m=chess.Move.from_uci(u);assert m in b.legal_moves,u
            c[m.uci()[2:4]]=c.pop(m.uci()[:2],0)+1;b.push(m)
    assert b.is_valid(),b.fen()
    return b,c

def after_position(b,counts,uci,tag=0):
    m=chess.Move.from_uci(uci);n=b.copy();c=dict(counts);a,z=uci[:2],uci[2:4]
    c[z]=c.get(a,0)+1;c.pop(a,None)
    victim=m.to_square+(-8 if b.turn else 8)
    if tag==3:c.pop(chess.square_name(victim),None)
    if b.is_castling(m):
        rank='1' if b.turn else '8';ra=('h' if chess.square_file(m.to_square)>4 else 'a')+rank;rz=('f' if chess.square_file(m.to_square)>4 else 'd')+rank
        c[rz]=c.pop(ra,0)+1
    n.push(m)
    if tag==3:n.remove_piece_at(victim)
    return n,c

def specs():
    family=['e2e4','e7e5','g1f3','d7d6','f1c4','c8g4','b1c3','b8c6']
    white_ep=['e2e4','a7a6','e4e5','d7d5']
    black_ep=['e2e4','c7c5','e4e5','c5c4','d2d4']
    castle=['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6']
    result=[
      dict(id='route_open',history=family,uci='f3e5',tag=0),
      dict(id='white_ep',history=white_ep,uci='e5d6',tag=3),
      dict(id='white_ep_expired',history=white_ep,uci='e5d6',tag=3,expired=True),
      dict(id='black_ep_audit',history=black_ep,uci='c4d3',tag=3),
      dict(id='ep_exposes_king',fen='4k3/8/8/r4pPK/8/8/8/8 w - f6 0 1',counts={'g5':3,'f5':1,'h5':4},previous='f7f5',uci='g5f6',tag=3),
      dict(id='castle_white_short',history=castle,uci='e1g1',tag=4),
      dict(id='castle_white_long',fen='r3k2r/ppp2ppp/2n5/8/8/5N2/PPP2PPP/R3K2R w KQkq - 0 1',uci='e1c1',tag=5),
      dict(id='castle_transit_attack',fen='r3k2r/ppp2ppp/2n5/8/2b5/5N2/PPP2PPP/R3K2R w KQkq - 0 1',uci='e1g1',tag=4),
      dict(id='castle_rook_path_attacked_audit',fen='1r4k1/8/8/8/8/8/8/R3K3 w Q - 0 1',uci='e1c1',tag=5),
      dict(id='pinned_rook',fen='4r1k1/ppp2ppp/8/8/8/8/PPP1RPPP/R3K2R w KQ - 0 1',uci='e2d2',tag=0),
      dict(id='ep_false_single_push_audit',fen='4k3/8/Pp6/8/8/8/8/4K3 w - - 0 1',counts={'a6':4,'b6':1},previous='b7b6',uci='a6b7',tag=3),
    ]
    for suffix,tag in [('q',1),('n',2),('r',6),('b',7)]:
        for capture in (False,True):
            result.append(dict(id=('promotion_capture_' if capture else 'promotion_')+suffix,fen='r5k1/1P3ppp/8/8/8/8/6PP/5RK1 w - - 0 1',counts={'b7':5},uci='b7'+('a8' if capture else 'b8')+suffix,tag=tag))
    return result

def prepare():
    tables=source_tables(KERNEL.read_text(encoding='utf-8'));cases=[]
    for sp in specs():
        b,c=position(sp.get('history',()),sp.get('fen'),sp.get('counts'))
        if sp.get('expired'):b.ep_square=None
        prev=0 if sp.get('expired') else encode(sp.get('previous') or (sp.get('history') or ['a8a8'])[-1])['value']
        history=[encode(u)['value'] for u in sp.get('history',())]
        if sp.get('expired'):history=[]
        m=chess.Move.from_uci(sp['uci']);legal=m in b.legal_moves
        # For rejected candidates this is deliberately only a hypothetical update.
        nxt,nc=after_position(b,c,sp['uci'],sp['tag'])
        case={**sp,'before':native_expected(b,c,tables),'after_expected':native_expected(nxt,nc,tables),'move':encode(sp['uci'],sp['tag']),'previous_move':prev,'history_encoded':history,'white_to_move':b.turn,'python_legal':legal,'touched_squares':[sp['uci'][:2],sp['uci'][2:4]]}
        if sp['tag']==3:case['touched_squares'].append(sp['uci'][2]+sp['uci'][1])
        if sp['tag'] in (4,5):
            rank=sp['uci'][1];case['touched_squares'] += [('h' if sp['tag']==4 else 'a')+rank,('f' if sp['tag']==4 else 'd')+rank]
        cases.append(case)
    result={'schema':'mrbits.episode03.native-input.v1','cases':cases}
    INPUT.write_text(json.dumps(result,indent=2),encoding='utf-8');return result

def build():
    data=json.loads(INPUT.read_text(encoding='utf-8'));native=json.loads(NATIVE.read_text(encoding='utf-8'));observed={c['id']:c for c in native['cases']};cases={}
    keys=('board','counters','white_mask','black_mask','engine_score','opponent_score','static_engine_minus_opponent')
    for sp in data['cases']:
        n=observed[sp['id']]
        before_ok=all(n['before'][k]==sp['before'][k] for k in keys)
        after_cells_ok=all(n['after'][k]==sp['after_expected'][k] for k in ('board','counters','white_mask','black_mask'))
        after_totals_ok=all(n['after'][k]==sp['after_expected'][k] for k in ('engine_score','opponent_score','static_engine_minus_opponent'))
        assert before_ok and after_cells_ok,(sp['id'],'native board/counter/mask mismatch')
        assert n['later_legal_candidate']==sp['python_legal'],(sp['id'],'later legal generator disagrees with python-chess')
        assert n['later_generator_restored'] and n['later_guard_restored'],sp['id']
        assert n['manual_restored'],sp['id']
        if sp['id']!='black_ep_audit':assert after_totals_ok,(sp['id'],'unexpected score mismatch')
        cases[sp['id']]={**sp,'native':n,'checks':{'native_before_matches':before_ok,'native_after_cells_counters_masks_match':after_cells_ok,'native_after_totals_match':after_totals_ok,'manual_restored':n['manual_restored'],'later_guard_restored':n['later_guard_restored'],'later_legal_matches_reference':True}}
    family=cases['route_open'];before=family['before'];after=family['after_expected']
    source=KERNEL.read_text(encoding='utf-8').splitlines();legal_source=LEGAL.read_text(encoding='utf-8').splitlines()
    excerpts={name:{'file':'lichess-bot-master/engines/Kernel.cpp','firstLine':a,'lastLine':z,'lines':source[a-1:z]} for name,a,z in [('precompute_contract',594,614),('pawn_ep_candidate',1265,1276),('rays_runtime',1400,1423),('castle_short_checks',1336,1346),('ep_make_white',1767,1807),('ep_undo',2172,2205)]}
    result={'schema':'mrbits.video.episode03.fixtures.v1','title':'Routes, Rules, and the Moves Between','source':{'originalKernelSha256':digest(KERNEL),'laterPositionSha256':digest(LEGAL),'originalPath':'lichess-bot-master/engines/Kernel.cpp','laterPath':'lichess-bot-master/engines/Kernels/V7 Position.hpp','nativeHarness':'research/episode03_kernel_trace.cpp','nativeReport':'research/episode03_native_trace.json'},'rules':{'source':'https://handbook.fide.com/chapter/E012023','articles':['3.7.3.1-3.7.3.5','3.8.2','3.9.2']},'tables':native['tables'],'anchor':{'before':before,'after':after,'move':family['move'],'bishopSquare':'g4','ray':['f3','e2','d1'],'blockerBefore':'f3','queen':'d1','history':family['history']},'cases':cases,'sourceExcerpts':excerpts,'boundaries':['Original GetMovesForThisPiece is not a general king-safety legal-move filter.','Original castling does include dedicated safety checks, but also rejects queenside castling when the rook-only b square is attacked.','Original en-passant candidate test uses destination pawn/move-counter context and can admit a first single-step example.','Original Black en-passant MakeChanges uses the White pawn square table for its moving pawn; the retained test records a score mismatch.','All selected manual undos and the later guard restore full tested position snapshots; correctness of one example does not prove every possible state.']}
    FIXTURE.write_text(json.dumps(result,indent=2),encoding='utf-8');return result

def verify(f):
    assert digest(KERNEL)==f['source']['originalKernelSha256']
    assert digest(LEGAL)==f['source']['laterPositionSha256']
    assert f['tables']['entries']==7660 and f['tables']['payload_bytes']==15320
    for name,c in f['cases'].items():
        b=chess.Board(c['before']['fen']);assert b.is_valid(),name
        assert (chess.Move.from_uci(c['uci']) in b.legal_moves)==c['python_legal']
        assert all(v for k,v in c['checks'].items() if k!='native_after_totals_match')
        assert c['checks']['native_after_totals_match']==(name!='black_ep_audit')
    return {'state':'pass','cases':len(f['cases']),'original_sha256':digest(KERNEL),'table_entries':f['tables']['entries'],'known_score_mismatch_cases':['black_ep_audit']}

def main():
    p=argparse.ArgumentParser();p.add_argument('--prepare',action='store_true');p.add_argument('--build',action='store_true');a=p.parse_args()
    if a.prepare:
        d=prepare();print(json.dumps({'state':'native-input-ready','cases':len(d['cases'])}));return
    d=build() if a.build else json.loads(FIXTURE.read_text(encoding='utf-8'));print(json.dumps(verify(d),indent=2))
if __name__=='__main__':main()
