import json
import os
import uuid

from loguru import logger

from app.services.accounts.detectors.facebook import FacebookDetector
from app.services.login_manager import LoginManager


class Api:
    def __init__(self):
        self.main_window = None
        self.active_managers = {}
        self.max_accounts = 2
        self.detectors = {
            'x': ...,
            'facebook': FacebookDetector(),
            'telegram': ...
        }

    def set_main_window(self, window):
        self.main_window = window

    def login(self, platform):
        logger.info('Start login')
        current_count = self._count_accounts(platform)
        if current_count >= self.max_accounts:
            self._notify_js('login_limit_reached', {'platform': platform})
            return

        if platform in self.active_managers:
            self._notify_js('login_error', {
                'platform': platform,
                'message': 'Login already in progress'
            })
            return

        detector = self.detectors.get(platform)
        if detector is None:
            self._notify_js('login_error', {'message': f'Unknown platform: {platform}'})
            return

        manager = LoginManager(detector, timeout=300)
        self.active_managers[platform] = manager
        manager.start(
            on_success=lambda session: self._on_login_success(platform, session),
            on_timeout=lambda: self._on_login_timeout(platform)
        )

    def _on_login_success(self, platform, session_data):

        if self._count_accounts(platform) >= self.max_accounts:
            del self.active_manager[platform]
            self._notify_js('login_limit_reached', {'platform': platform})
            return

        account_id = str(uuid.uuid4())[:8]
        self._save_session(platform, account_id, session_data)
        del self.active_managers[platform]
        self._notify_js('login_success', {
            'platform': platform,
            'account_id': account_id,
            'account_name': session_data.get('account_name', 'Unknown'),
        })

    def _on_login_timeout(self, platform):
        self.active_manager = None
        self._notify_js('login_error', {
            'platform': platform,
            'message': 'Timeout: could not confirm login automatically'
        })

    def _check_session_status(self, platform, session_data):
        if platform == 'facebook':
            cookies = session_data.get('cookies', {})
            return 'ok' if 'c_user' in cookies else 'error'
        return 'error'

    def get_connected_accounts(self):
        result = []
        for platform in self.detectors.keys():
            folder = f'sessions/{platform}'
            if not os.path.exists(folder):
                continue
            for filename in os.listdir(folder):
                if not filename.endswith('.json'):
                    continue
                with open(f'{folder}/{filename}', encoding='utf-8') as f:
                    data = json.load(f)

                status = self._check_session_status(platform, data)
                result.append({
                    'id': filename.replace('.json', ''),
                    'platform': platform,
                    'name': data.get('account_name', 'Unknown'),
                    'status': status
                })
        return result

    def validate_account(self, platform: str, account_id: str):
        path = f'sessions/{platform}/{account_id}.json'
        if not os.path.exists(path):
            return {'status': 'error'}

        with open(path, encoding='utf-8') as f:
            data = json.load(f)

        detector = self.detectors[platform]
        is_valid = detector.probe_session_live(data)

        return {'account_id': account_id, 'status': 'ok' if is_valid else 'error'}

    def _count_accounts(self, platform: str) -> int:
        folder = f'sessions/{platform}'
        if not os.path.exists(folder):
            return 0
        return len([f for f in os.listdir(folder) if f.endswith('.json')])

    def _save_session(self, platform, account_id, session_data):
        folder = f'sessions/{platform}'
        os.makedirs(folder, exist_ok=True)
        path = f'{folder}/{account_id}.json'
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(session_data, f, indent=2, ensure_ascii=False)

    def _notify_js(self, event: str, payload: dict):
        if self.main_window is None:
            return
        js = f"window.dispatchEvent(new CustomEvent('{event}', {{detail: {json.dumps(payload)}}}))"
        self.main_window.evaluate_js(js)
