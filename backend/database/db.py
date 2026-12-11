import os
import time
import sqlite3
import json
import tempfile
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables
load_dotenv(Path(__file__).resolve().parent.parent / '.env')

DB_TYPE = "sqlite"
_pg_cooldown_until = 0.0

def _clean_env(name, default=""):
    """Read an environment variable and strip accidental whitespace or wrapping quotes."""
    val = os.getenv(name, default)
    return (val or default).strip().strip('"').strip("'").strip()


def _format_db_diagnostics(db_url="", host=None, port=None, user=None, password=None):
    """Build a safe, password-free diagnostic string for PostgreSQL connection failures."""
    from urllib.parse import urlparse

    if db_url:
        try:
            parsed = urlparse(db_url)
            pw = parsed.password or ""
            flags = [
                "mode=url",
                f"user={parsed.username or '<missing>'}",
                f"host={parsed.hostname or '<missing>'}",
                f"port={parsed.port or '<default>'}",
                f"pw_len={len(pw)}",
                f"has_brackets={'[' in pw or ']' in pw}",
            ]
            if db_url.count("@") > 1:
                flags.append("unencoded_at=True")
            if "#" in db_url:
                flags.append("unencoded_hash=True")
            return " ".join(flags)
        except Exception:
            scheme_rest = db_url.split("://", 1)[-1]
            before_at, sep, after_at = scheme_rest.rpartition("@")
            safe_user = before_at.split(":", 1)[0] if (sep and ":" in before_at) else "<unknown>"
            safe_host = after_at.split("/", 1)[0].split("?", 1)[0] if sep else "<unknown>"
            has_brackets = ("[" in db_url) or ("]" in db_url)
            return (
                f"mode=url parse_error=True user={safe_user} host={safe_host} "
                f"at_count={db_url.count('@')} has_brackets={has_brackets} has_hash={'#' in db_url}"
            )

    pw = password or ""
    has_brackets = ("[" in pw) or ("]" in pw)
    return (
        f"mode=params user={user or '<missing>'} host={host or '<missing>'} "
        f"port={port or '<default>'} pw_len={len(pw)} has_brackets={has_brackets}"
    )


def get_db_connection():
    """
    Returns a database connection. Connects to PostgreSQL/Supabase if configured,
    or smoothly defaults to SQLite (using system temp dir on read-only serverless FS).
    """
    global DB_TYPE, _pg_cooldown_until
    
    # Try PostgreSQL / Supabase if psycopg2 is installed and DB_TYPE is postgres
    db_type_env = _clean_env("DB_TYPE", "sqlite").lower()
    if db_type_env in ("postgres", "postgresql") and time.time() >= _pg_cooldown_until:
        db_url = ""
        host = port = user = password = None
        try:
            import psycopg2
            import psycopg2.extras
            db_url = _clean_env("DATABASE_URL")
            has_placeholder = (
                "your_database_password" in db_url.lower()
                or "[your-password]" in db_url.lower()
            )
            if db_url and not has_placeholder:
                if "sslmode=" not in db_url and "localhost" not in db_url and "127.0.0.1" not in db_url:
                    db_url += ("&" if "?" in db_url else "?") + "sslmode=require"
                conn = psycopg2.connect(db_url, connect_timeout=4)
                DB_TYPE = "postgres"
                return conn
            elif has_placeholder:
                _pg_cooldown_until = time.time() + 15.0
                diag = _format_db_diagnostics(db_url=db_url)
                print(
                    f"⚠️ [Supabase/PostgreSQL Config Notice] DATABASE_URL still contains a placeholder "
                    f"password ({diag}). Falling back to SQLite."
                )
            else:
                host = _clean_env("DB_HOST", "127.0.0.1")
                port = int(_clean_env("DB_PORT", "5432"))
                user = _clean_env("DB_USER", "postgres")
                password = _clean_env("DB_PASSWORD", "")
                database = _clean_env("DB_NAME", "postgres")
                sslmode = _clean_env("DB_SSLMODE", "require" if "supabase" in host else "prefer")
                conn = psycopg2.connect(
                    host=host,
                    port=port,
                    user=user,
                    password=password,
                    dbname=database,
                    sslmode=sslmode,
                    connect_timeout=4
                )
                DB_TYPE = "postgres"
                return conn
        except Exception as e:
            _pg_cooldown_until = time.time() + 15.0
            diag = _format_db_diagnostics(
                db_url=db_url, host=host, port=port, user=user, password=password
            )
            print(f"⚠️ [Supabase/PostgreSQL Connection Notice] Falling back to SQLite ({diag}): {e}")

    # Default Portable SQLite Engine (uses system temp dir on read-only serverless filesystems like Vercel)
    DB_TYPE = "sqlite"
    db_dir = Path(__file__).resolve().parent
    sqlite_file = Path(tempfile.gettempdir()) / "srinivasa.db"
    is_serverless = bool(os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
    if not is_serverless:
        try:
            db_dir.mkdir(exist_ok=True)
            if os.access(db_dir, os.W_OK):
                sqlite_file = db_dir / "srinivasa.db"
        except Exception:
            pass

    conn = sqlite3.connect(str(sqlite_file), timeout=10)
    conn.row_factory = sqlite3.Row
    return conn

def get_db_type():
    return DB_TYPE

EMBEDDED_SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) DEFAULT 'customer',
    full_name VARCHAR(150),
    phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    department VARCHAR(50) NOT NULL,
    slug VARCHAR(100) UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    subtitle TEXT,
    department VARCHAR(50) NOT NULL,
    category VARCHAR(100) NOT NULL,
    age_group VARCHAR(50) DEFAULT 'Adults',
    fabric VARCHAR(100) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    original_price DECIMAL(10, 2),
    stock INT DEFAULT 10,
    image_url TEXT NOT NULL,
    images JSON,
    colors JSON,
    weave VARCHAR(100),
    zari VARCHAR(100),
    occasion VARCHAR(100),
    origin VARCHAR(150) DEFAULT 'Kanchipuram, Tamil Nadu',
    silk_mark BOOLEAN DEFAULT TRUE,
    handloom_mark BOOLEAN DEFAULT TRUE,
    hsn_code VARCHAR(50) DEFAULT '50072010',
    description TEXT,
    rating DECIMAL(3, 2) DEFAULT 4.9,
    reviews_count INT DEFAULT 128,
    is_featured BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(64) PRIMARY KEY,
    order_id VARCHAR(64) UNIQUE,
    order_number VARCHAR(64) UNIQUE,
    customer_name VARCHAR(150) NOT NULL DEFAULT 'Valued Patron',
    customer_email VARCHAR(150) DEFAULT '',
    email VARCHAR(150) DEFAULT '',
    customer_phone VARCHAR(25) DEFAULT '',
    mobile_number VARCHAR(25) DEFAULT '',
    shipping_address TEXT NOT NULL DEFAULT '',
    city VARCHAR(100) DEFAULT 'Chennai',
    state VARCHAR(100) DEFAULT 'Tamil Nadu',
    pincode VARCHAR(20) DEFAULT '600001',
    subtotal DECIMAL(12, 2) DEFAULT 0.00,
    discount DECIMAL(12, 2) DEFAULT 0.00,
    tax DECIMAL(12, 2) DEFAULT 0.00,
    shipping_fee DECIMAL(12, 2) DEFAULT 0.00,
    amount DECIMAL(12, 2) DEFAULT 0.00,
    total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    currency VARCHAR(10) DEFAULT 'INR',
    payment_method VARCHAR(50) DEFAULT 'UPI',
    status VARCHAR(50) DEFAULT 'pending',
    payment_status VARCHAR(50) DEFAULT 'Pending',
    utr_number VARCHAR(120) DEFAULT '',
    upi_ref_no VARCHAR(120) DEFAULT '',
    order_status VARCHAR(50) DEFAULT 'Pending Dispatch',
    fulfillment_status VARCHAR(50) DEFAULT 'Pending Dispatch',
    tracking_number VARCHAR(100),
    courier VARCHAR(100) DEFAULT 'BlueDart Express',
    shipping_carrier VARCHAR(100) DEFAULT 'BlueDart Express',
    cart_items JSON,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
    id VARCHAR(64) PRIMARY KEY,
    order_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    product_name VARCHAR(255) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    color VARCHAR(100),
    blouse_option VARCHAR(100) DEFAULT 'Unstitched Fabric',
    blouse_measurements JSON,
    total_price DECIMAL(12, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS coupons (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    discount_percent DECIMAL(5, 2) NOT NULL DEFAULT 10.00,
    max_discount DECIMAL(10, 2),
    min_order_value DECIMAL(10, 2) DEFAULT 0.00,
    is_active INT DEFAULT 1,
    valid_until TIMESTAMP,
    badge VARCHAR(100) DEFAULT 'Festive Discount',
    title VARCHAR(255),
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reviews (
    id VARCHAR(64) PRIMARY KEY,
    product_id VARCHAR(64),
    author VARCHAR(150) NOT NULL,
    location VARCHAR(150),
    rating INT DEFAULT 5,
    title VARCHAR(255),
    comment TEXT,
    dept VARCHAR(50),
    softness_score INT DEFAULT 10,
    verified BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS feedbacks (
    id VARCHAR(64) PRIMARY KEY,
    author VARCHAR(150) NOT NULL,
    location VARCHAR(150),
    rating INT DEFAULT 5,
    softness_score INT DEFAULT 10,
    title VARCHAR(255),
    comment TEXT,
    dept VARCHAR(50),
    verified BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS subscribers (
    id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(50) DEFAULT '',
    product_id VARCHAR(64) DEFAULT 'GENERAL',
    product_title VARCHAR(255) DEFAULT 'Srinivasa Heritage Circle',
    customer_name VARCHAR(150) DEFAULT 'Valued Patron',
    size VARCHAR(50) DEFAULT '',
    status VARCHAR(50) DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bulk_orders (
    id VARCHAR(64) PRIMARY KEY,
    bulk_order_id VARCHAR(64) UNIQUE NOT NULL,
    institution_name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(150) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(150),
    package_title VARCHAR(255),
    category VARCHAR(100),
    total_units INT DEFAULT 1,
    total_amount DECIMAL(12, 2) DEFAULT 0.00,
    status VARCHAR(50) DEFAULT 'pending',
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS store_state (
    key VARCHAR(100) PRIMARY KEY,
    data JSON NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO coupons (id, code, discount_percent, max_discount, min_order_value, is_active)
VALUES 
    ('cp-1', 'HERITAGE10', 10.0, 1000.0, 1000.0, 1),
    ('cp-2', 'SRINIVASA20', 20.0, 2500.0, 3000.0, 1),
    ('cp-3', 'BRIDAL15', 15.0, 5000.0, 10000.0, 1);

INSERT OR IGNORE INTO users (id, username, email, password_hash, role, full_name)
VALUES 
    ('usr-admin', 'admin', 'admin@srinivasatextiles.com', '$2b$10$lhouF5ajx3njWvHQIQaBteTDFagw45sBWOtQdua1FEh7J4FZIk1p2', 'admin', 'Master Weaver Admin');

INSERT OR IGNORE INTO reviews (id, product_id, author, location, rating, title, comment, dept, softness_score, verified)
VALUES
    ('rev-1', 'ST-KAN-001', 'Meenakshi Sundaram', 'Chennai, TN', 5, 'Exquisite Bridal Korvai Saree', 'The zari luster and pure mulberry silk fall are truly royal. Delivered with authentic Silk Mark certification.', 'Women', 10, TRUE),
    ('rev-2', 'ST-MEN-001', 'Karthik Narayanan', 'Bengaluru, KA', 5, 'Magnificent Mulberry Silk Set', 'Wore this for our family muhurtham. The comfort and pure silk sheen exceeded all expectations.', 'Men', 9, TRUE);
"""

POSTGRES_MIGRATIONS = [
    "ALTER TABLE products ADD COLUMN IF NOT EXISTS subtitle TEXT",
    "ALTER TABLE products ADD COLUMN IF NOT EXISTS age_group TEXT DEFAULT 'Adults'",
    "ALTER TABLE products ADD COLUMN IF NOT EXISTS rating NUMERIC DEFAULT 4.9",
    "ALTER TABLE products ADD COLUMN IF NOT EXISTS reviews_count INTEGER DEFAULT 128",
    "ALTER TABLE products ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false",
    "ALTER TABLE products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now()",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_id TEXT",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_number TEXT",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_email TEXT DEFAULT ''",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_phone TEXT DEFAULT ''",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS city TEXT DEFAULT 'Chennai'",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS state TEXT DEFAULT 'Tamil Nadu'",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS pincode TEXT DEFAULT '600001'",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal NUMERIC DEFAULT 0",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount NUMERIC DEFAULT 0",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS tax NUMERIC DEFAULT 0",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_fee NUMERIC DEFAULT 0",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR'",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_status TEXT DEFAULT 'Pending Dispatch'",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_carrier TEXT DEFAULT 'BlueDart Express'",
    "ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now()",
    "ALTER TABLE subscribers ALTER COLUMN product_id SET DEFAULT 'GENERAL'",
    "ALTER TABLE subscribers ALTER COLUMN product_title SET DEFAULT 'Srinivasa Heritage Circle'",
    "ALTER TABLE subscribers ALTER COLUMN customer_name SET DEFAULT 'Valued Patron'",
    "ALTER TABLE subscribers ALTER COLUMN phone SET DEFAULT ''"
]

def _ensure_sqlite_columns(cursor):
    """Safely adds any newly unified columns to pre-existing local SQLite databases."""
    table_cols = {}
    for tbl in ["products", "orders", "coupons", "subscribers"]:
        cursor.execute(f"PRAGMA table_info({tbl})")
        table_cols[tbl] = {row[1] for row in cursor.fetchall()}

    additions = {
        "products": [
            ("subtitle", "TEXT"),
            ("age_group", "VARCHAR(50) DEFAULT 'Adults'"),
            ("rating", "DECIMAL(3,2) DEFAULT 4.9"),
            ("reviews_count", "INT DEFAULT 128"),
        ],
        "orders": [
            ("order_id", "VARCHAR(64)"),
            ("amount", "DECIMAL(12,2) DEFAULT 0.00"),
            ("email", "VARCHAR(150) DEFAULT ''"),
            ("mobile_number", "VARCHAR(25) DEFAULT ''"),
            ("status", "VARCHAR(50) DEFAULT 'pending'"),
            ("utr_number", "VARCHAR(120) DEFAULT ''"),
            ("upi_ref_no", "VARCHAR(120) DEFAULT ''"),
            ("fulfillment_status", "VARCHAR(50) DEFAULT 'Pending Dispatch'"),
            ("courier", "VARCHAR(100) DEFAULT 'BlueDart Express'"),
            ("cart_items", "JSON"),
        ],
        "coupons": [
            ("badge", "VARCHAR(100) DEFAULT 'Festive Discount'"),
            ("title", "VARCHAR(255)"),
            ("description", "TEXT"),
        ],
    }
    for tbl, cols in additions.items():
        for col, col_def in cols:
            if col not in table_cols.get(tbl, set()):
                try:
                    cursor.execute(f"ALTER TABLE {tbl} ADD COLUMN {col} {col_def}")
                except Exception:
                    pass

def init_db():
    """
    Initializes database schema safely across both PostgreSQL (Supabase) and SQLite.
    """
    conn = get_db_connection()
    try:
        if DB_TYPE == "postgres":
            cursor = conn.cursor()
            # Fast-path check for Vercel cold starts: skip heavy DDL if unified schema already exists
            already_ready = False
            try:
                cursor.execute("""
                    SELECT
                      (SELECT COUNT(*) FROM information_schema.tables
                       WHERE table_schema = 'public' AND table_name IN ('users', 'orders', 'order_items', 'products', 'coupons', 'store_state')) AS tbl_cnt,
                      (SELECT COUNT(*) FROM information_schema.columns
                       WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'order_number') AS has_ord_num
                """)
                row = cursor.fetchone()
                if row and row[0] >= 6 and row[1] >= 1:
                    already_ready = True
            except Exception:
                conn.rollback()

            if not already_ready:
                pg_schema = EMBEDDED_SCHEMA.replace("INSERT OR IGNORE INTO", "INSERT INTO").replace("JSON", "JSONB")
                pg_statements = [s.strip() for s in pg_schema.split(";") if s.strip()]
                for stmt in pg_statements:
                    if stmt.startswith("INSERT INTO"):
                        stmt += " ON CONFLICT DO NOTHING"
                    try:
                        cursor.execute(stmt)
                        conn.commit()
                    except Exception as stmt_err:
                        conn.rollback()
                        print(f"⚠️ Postgres statement notice: {stmt_err}")
                for mig in POSTGRES_MIGRATIONS:
                    try:
                        cursor.execute(mig)
                        conn.commit()
                    except Exception:
                        conn.rollback()
            cursor.close()
        else:
            cursor = conn.cursor()
            cursor.executescript(EMBEDDED_SCHEMA)
            _ensure_sqlite_columns(cursor)
            conn.commit()
            cursor.close()
        print(f"✅ Database initialized successfully using {DB_TYPE.upper()} engine.")
    except Exception as err:
        print(f"⚠️ Database initialization notice: {err}")
    finally:
        conn.close()

def query_db(query, args=(), one=False):
    """
    Helper function to query database and return dictionary objects.
    """
    conn = get_db_connection()
    try:
        if DB_TYPE == "postgres":
            import psycopg2.extras
            cursor = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
            cursor.execute(query, args)
            rv = cursor.fetchall()
            cursor.close()
            return (dict(rv[0]) if rv else None) if one else [dict(r) for r in rv]
        else:
            sqlite_query = query.replace("%s", "?")
            cursor = conn.cursor()
            cursor.execute(sqlite_query, args)
            rv = [dict(row) for row in cursor.fetchall()]
            cursor.close()
            return (rv[0] if rv else None) if one else rv
    finally:
        conn.close()

def execute_db(query, args=()):
    """
    Helper function to execute INSERT/UPDATE/DELETE queries.
    """
    conn = get_db_connection()
    try:
        if DB_TYPE == "postgres":
            cursor = conn.cursor()
            cursor.execute(query, args)
            conn.commit()
            affected = cursor.rowcount
            cursor.close()
            return affected
        else:
            sqlite_query = query.replace("%s", "?")
            cursor = conn.cursor()
            cursor.execute(sqlite_query, args)
            conn.commit()
            affected = cursor.rowcount
            cursor.close()
            return affected
    finally:
        conn.close()
