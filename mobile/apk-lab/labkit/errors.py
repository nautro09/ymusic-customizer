"""Exception hierarchy shared by the lab."""

from __future__ import annotations


class LabError(RuntimeError):
    """Base error that is safe to show to the user without a traceback."""


class ToolError(LabError):
    """A required external tool is missing, broken or failed."""


class BuildError(LabError):
    """The APK build pipeline failed."""


class VerifyError(LabError):
    """Post-build or standalone APK verification failed."""


class ModError(LabError):
    """A mod manifest or hook is invalid or failed to apply."""


class DeviceError(LabError):
    """An adb operation failed."""
