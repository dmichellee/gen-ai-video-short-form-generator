import json
import uuid
from datetime import datetime, timezone
from db_utils.connection import get_db_connection
from db_utils.queries import (
    get_history, create_history, list_histories, delete_history, update_history_stage,
    get_highlight, list_highlights, update_highlight,
    list_galleries, delete_gallery, put_gallery,
)


def lambda_handler(event, context):
    """Routes CRUD operations for History, Highlight, and Gallery."""
    conn = get_db_connection()
    try:
        args = event.get('arguments', {})
        field_name = event.get('fieldName', '')

        # Use the identity context for owner filtering
        identity = event.get('identity', {})
        owner = identity.get('sub', identity.get('username', ''))

        result = route(field_name, args, owner, conn)
        return serialize_result(result)
    finally:
        conn.close()


def route(field_name, args, owner, conn):
    # History operations
    if field_name == 'listHistories':
        rows = list_histories(conn, owner)
        return [serialize_row(r, 'history') for r in rows]
    elif field_name == 'getHistory':
        return serialize_row(get_history(conn, args['id']), 'history')
    elif field_name == 'createHistory':
        data = {
            'video_name': args['videoName'],
            'model_id': args['modelID'],
            'shortified': False,
            'stage': 0,
            'number_of_videos': args.get('numberOfVideos', 1),
            'theme': args.get('theme', 'general'),
            'video_length': args.get('videoLength', 60),
            'owner': owner,
        }
        return serialize_row(create_history(conn, data), 'history')
    elif field_name == 'updateHistoryStage':
        update_history_stage(conn, args['id'], args['stage'])
        return serialize_row(get_history(conn, args['id']), 'history')
    elif field_name == 'deleteHistory':
        return serialize_row(delete_history(conn, args['id']), 'history')

    # Highlight operations
    elif field_name == 'listHighlights':
        rows = list_highlights(conn, args['VideoName'])
        return [serialize_row(r, 'highlight') for r in rows]
    elif field_name == 'getHighlight':
        return serialize_row(get_highlight(conn, args['VideoName'], args['Index']), 'highlight')
    elif field_name == 'updateHighlight':
        update_highlight(conn, args['VideoName'], args['Index'], {'question': args['Question']})
        return serialize_row(get_highlight(conn, args['VideoName'], args['Index']), 'highlight')

    # Gallery operations
    elif field_name == 'listGalleries':
        limit = args.get('limit', 3)
        offset = args.get('offset', 0)
        rows = list_galleries(conn, args.get('type', 'gallery'), limit + 1, offset)
        has_more = len(rows) > limit
        if has_more:
            rows = rows[:limit]
        return {
            'items': [serialize_row(r, 'gallery') for r in rows],
            'hasMore': has_more,
        }
    elif field_name == 'deleteGallery':
        return serialize_row(delete_gallery(conn, args['id']), 'gallery')

    return None


def serialize_result(result):
    """Pass through - serialization is now done in route()."""
    return result


def serialize_row(row, model_type='history'):
    """Convert a single database row dict to JSON-serializable form.

    Maps snake_case DB column names to the field names expected by the
    AppSync schema, which differ between History, Highlight, and Gallery.
    """
    if row is None:
        return None

    # Common mappings shared across models
    common_map = {
        'created_at': 'createdAt',
        'updated_at': 'updatedAt',
    }

    # Model-specific mappings
    history_map = {
        **common_map,
        'video_name': 'videoName',
        'model_id': 'modelID',
        'number_of_videos': 'numberOfVideos',
        'video_length': 'videoLength',
    }

    highlight_map = {
        **common_map,
        'video_name': 'VideoName',
        'index': 'Index',
        'question': 'Question',
        'text': 'Text',
    }

    gallery_map = {
        **common_map,
        'history_id': 'historyId',
        'highlight_id': 'highlightId',
    }

    key_map = {
        'history': history_map,
        'highlight': highlight_map,
        'gallery': gallery_map,
    }.get(model_type, common_map)

    result = {}
    for k, v in row.items():
        mapped_key = key_map.get(k, k)
        if isinstance(v, datetime):
            result[mapped_key] = v.isoformat()
        elif isinstance(v, uuid.UUID):
            result[mapped_key] = str(v)
        elif hasattr(v, 'isoformat'):
            result[mapped_key] = v.isoformat()
        else:
            result[mapped_key] = v
    return result
