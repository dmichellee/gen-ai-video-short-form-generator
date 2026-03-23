"""Query helpers for Aurora PostgreSQL that replace DynamoDB operations.

Every function accepts an open psycopg2 connection as its first argument
and uses parameterized queries with %s placeholders to prevent SQL injection.
Dict-like rows are returned via psycopg2.extras.RealDictCursor.
"""

import json

from psycopg2.extras import RealDictCursor


# ---------------------------------------------------------------------------
# History helpers
# ---------------------------------------------------------------------------

def get_history(conn, history_id):
    """Fetch a single history record by id.

    Returns:
        dict or None
    """
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute("SELECT * FROM history WHERE id = %s", (str(history_id),))
        return cur.fetchone()


def update_history_stage(conn, history_id, stage):
    """Update the stage field on a history record."""
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE history SET stage = %s, updated_at = NOW() WHERE id = %s",
            (stage, str(history_id)),
        )


def update_history_shot_changes(conn, history_id, shot_changes_json):
    """Update the shot_changes JSONB field on a history record.

    Args:
        conn: psycopg2 connection.
        history_id: UUID of the history row.
        shot_changes_json: a Python object (list/dict) that will be
            serialised to JSON, or a JSON string.
    """
    if isinstance(shot_changes_json, str):
        value = shot_changes_json
    else:
        value = json.dumps(shot_changes_json)

    with conn.cursor() as cur:
        cur.execute(
            "UPDATE history SET shot_changes = %s::jsonb, updated_at = NOW() WHERE id = %s",
            (value, str(history_id)),
        )


def create_history(conn, data_dict):
    """Insert a new history record and return the created row.

    Args:
        conn: psycopg2 connection.
        data_dict: dict with column names as keys. 'id' is optional --
            the database generates one when omitted.

    Returns:
        dict of the newly created row.
    """
    columns = list(data_dict.keys())
    placeholders = ", ".join(["%s"] * len(columns))
    col_names = ", ".join(columns)
    values = [data_dict[c] for c in columns]

    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(
            f"INSERT INTO history ({col_names}) VALUES ({placeholders}) RETURNING *",
            values,
        )
        return cur.fetchone()


def list_histories(conn, owner):
    """List all history records for a given owner.

    Returns:
        list of dicts.
    """
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(
            "SELECT * FROM history WHERE owner = %s ORDER BY created_at DESC",
            (owner,),
        )
        return cur.fetchall()


def delete_history(conn, history_id):
    """Delete a history record by id.

    Returns:
        dict of the deleted row or None if not found.
    """
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(
            "DELETE FROM history WHERE id = %s RETURNING *",
            (str(history_id),),
        )
        return cur.fetchone()


# ---------------------------------------------------------------------------
# Highlight helpers
# ---------------------------------------------------------------------------

def put_highlight(conn, highlight_data):
    """Insert or update a highlight record (upsert).

    Uses INSERT ... ON CONFLICT (video_name, index) DO UPDATE to mirror
    the DynamoDB put_item semantics.
    """
    columns = list(highlight_data.keys())
    placeholders = ", ".join(["%s"] * len(columns))
    col_names = ", ".join(columns)
    values = [highlight_data[c] for c in columns]

    # Build the SET clause for the ON CONFLICT update, excluding the PK columns.
    update_cols = [c for c in columns if c not in ("video_name", "index")]
    if update_cols:
        set_clause = ", ".join([f"{c} = EXCLUDED.{c}" for c in update_cols])
        set_clause += ", updated_at = NOW()"
    else:
        set_clause = "updated_at = NOW()"

    with conn.cursor() as cur:
        cur.execute(
            f"INSERT INTO highlight ({col_names}) VALUES ({placeholders}) "
            f"ON CONFLICT (video_name, index) DO UPDATE SET {set_clause}",
            values,
        )


def get_highlight(conn, video_name, index):
    """Fetch a single highlight by its composite key.

    Returns:
        dict or None
    """
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(
            "SELECT * FROM highlight WHERE video_name = %s AND index = %s",
            (video_name, str(index)),
        )
        return cur.fetchone()


def list_highlights(conn, video_name):
    """List all highlights for a given video name.

    Returns:
        list of dicts.
    """
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(
            "SELECT * FROM highlight WHERE video_name = %s ORDER BY index",
            (video_name,),
        )
        return cur.fetchall()


def update_highlight(conn, video_name, index, updates_dict):
    """Update specific fields on a highlight record.

    Args:
        conn: psycopg2 connection.
        video_name: partition key value.
        index: sort key value.
        updates_dict: dict of column -> new value.
    """
    if not updates_dict:
        return

    set_parts = []
    values = []
    for col, val in updates_dict.items():
        set_parts.append(f"{col} = %s")
        values.append(val)

    set_parts.append("updated_at = NOW()")
    set_clause = ", ".join(set_parts)

    values.extend([video_name, str(index)])

    with conn.cursor() as cur:
        cur.execute(
            f"UPDATE highlight SET {set_clause} WHERE video_name = %s AND index = %s",
            values,
        )


# ---------------------------------------------------------------------------
# Gallery helpers
# ---------------------------------------------------------------------------

def put_gallery(conn, gallery_data):
    """Insert a new gallery record."""
    columns = list(gallery_data.keys())
    placeholders = ", ".join(["%s"] * len(columns))
    col_names = ", ".join(columns)
    values = [gallery_data[c] for c in columns]

    with conn.cursor() as cur:
        cur.execute(
            f"INSERT INTO gallery ({col_names}) VALUES ({placeholders})",
            values,
        )


def list_galleries(conn, type_val="gallery", limit=50, offset=0):
    """List gallery records filtered by type, ordered by created_at DESC.

    Mirrors the DynamoDB GSI query on (type, createdAt).

    Returns:
        list of dicts.
    """
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(
            "SELECT * FROM gallery WHERE type = %s ORDER BY created_at DESC LIMIT %s OFFSET %s",
            (type_val, limit, offset),
        )
        return cur.fetchall()


def delete_gallery(conn, gallery_id):
    """Delete a gallery record by id.

    Returns:
        dict of the deleted row or None if not found.
    """
    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        cur.execute(
            "DELETE FROM gallery WHERE id = %s RETURNING *",
            (str(gallery_id),),
        )
        return cur.fetchone()
