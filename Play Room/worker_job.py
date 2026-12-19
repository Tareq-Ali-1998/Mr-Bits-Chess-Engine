"""Tie native searches to the Python process, even if its console is closed."""
import ctypes as ct
from ctypes import wintypes as win
import os
import warnings


class BasicLimits(ct.Structure):
    _fields_ = [
        ("process_time", ct.c_int64), ("job_time", ct.c_int64), ("flags", win.DWORD),
        ("minimum_working_set", ct.c_size_t), ("maximum_working_set", ct.c_size_t),
        ("active_process_limit", win.DWORD), ("affinity", ct.c_size_t),
        ("priority_class", win.DWORD), ("scheduling_class", win.DWORD),
    ]


class ExtendedLimits(ct.Structure):
    _fields_ = [
        ("basic", BasicLimits), ("io_counters", ct.c_uint64 * 6),
        ("process_memory", ct.c_size_t), ("job_memory", ct.c_size_t),
        ("peak_process", ct.c_size_t), ("peak_job", ct.c_size_t),
    ]


class WorkerJob:
    """One non-inheritable Windows job per pool, like Kernel Workers.hpp."""

    def __init__(self):
        self.handle = None
        if os.name != "nt":
            return
        api = self.api = ct.WinDLL("kernel32", use_last_error=True)
        api.CreateJobObjectW.argtypes = (ct.c_void_p, win.LPCWSTR)
        api.CreateJobObjectW.restype = win.HANDLE
        api.SetInformationJobObject.argtypes = (win.HANDLE, ct.c_int, ct.c_void_p, win.DWORD)
        api.AssignProcessToJobObject.argtypes = (win.HANDLE, win.HANDLE)
        api.CloseHandle.argtypes = (win.HANDLE,)
        self.handle = api.CreateJobObjectW(None, None)
        limits = ExtendedLimits()
        limits.basic.flags = 0x2000 | 0x0400  # KILL_ON_JOB_CLOSE | DIE_ON_UNHANDLED_EXCEPTION
        if not self.handle or not api.SetInformationJobObject(self.handle, 9, ct.byref(limits), ct.sizeof(limits)):
            warnings.warn(f"Worker job unavailable: {ct.WinError(ct.get_last_error())}")
            self.close()

    def attach(self, process):
        if self.handle and not self.api.AssignProcessToJobObject(self.handle, int(process._handle)):
            warnings.warn(f"Could not attach worker {process.pid} to job: {ct.WinError(ct.get_last_error())}")

    def close(self):
        if self.handle:
            self.api.CloseHandle(self.handle)
            self.handle = None
