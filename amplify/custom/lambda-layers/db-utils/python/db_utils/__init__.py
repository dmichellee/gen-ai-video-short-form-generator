"""db_utils - Database utility layer for Aurora PostgreSQL Lambda functions.

Provides connection helpers and query functions that replace DynamoDB operations.

Usage in Lambda functions:
    from db_utils.connection import get_db_connection
    from db_utils.queries import get_history, put_highlight
"""

__all__ = [
    "connection",
    "queries",
]
