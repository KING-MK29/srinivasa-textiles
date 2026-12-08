import logging
import os
import sys
import tempfile
from pathlib import Path

def _resolve_log_file():
    """Resolves a writable log path, using temp storage on read-only serverless environments like Vercel."""
    candidates = []
    if not (os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME")):
        candidates.append(Path(__file__).resolve().parent.parent / "logs")
    candidates.append(Path(tempfile.gettempdir()) / "srinivasa_logs")

    for log_dir in candidates:
        try:
            log_dir.mkdir(parents=True, exist_ok=True)
            log_path = log_dir / "app.log"
            with open(log_path, "a", encoding="utf-8"):
                pass
            return log_path
        except Exception:
            continue
    return None

def setup_logger(name="srinivasa_api"):
    """
    Sets up a structured logger with console and safe file output.
    """
    logger = logging.getLogger(name)
    logger.setLevel(logging.INFO)
    
    if not logger.handlers:
        # Console Formatter (captured natively by Vercel Logs & local stdout)
        console_handler = logging.StreamHandler(sys.stdout)
        console_formatter = logging.Formatter(
            "[%(asctime)s] [%(levelname)s] in %(module)s: %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S"
        )
        console_handler.setFormatter(console_formatter)
        logger.addHandler(console_handler)

        # File Formatter (only when filesystem path is writable)
        log_file = _resolve_log_file()
        if log_file is not None:
            try:
                file_handler = logging.FileHandler(str(log_file), encoding="utf-8")
                file_formatter = logging.Formatter(
                    '{"timestamp": "%(asctime)s", "level": "%(levelname)s", "module": "%(module)s", "message": "%(message)s"}'
                )
                file_handler.setFormatter(file_formatter)
                logger.addHandler(file_handler)
            except Exception as e:
                print(f"Notice: Console-only logging active ({e})")

    return logger

logger = setup_logger()
