import threading
import time

import webview
from loguru import logger

from app.services.accounts.detectors.facebook import LoginDetector

class LoginManager:
    def __init__(self, detector: LoginDetector, timeout=3000, pool_interval=1.5):
        self.detector = detector
        self.timeout = timeout
        self.pool_interval = pool_interval
        self.window = None
        self._stop = False

    def start(self, on_success, on_timeout):
        logger.info('Start login manager')

        self.window = webview.create_window(
            f'Login {self.detector.name}',
            self.detector.login_url,
            width=500,
            height=650,
        )

        logger.info('create window')

        self.window.events.loaded += self._on_page_loaded()
        self.window.events.closed += lambda: setattr(self, '_stop', True)

        logger.info('Start thread')
        threading.Thread(
            target=self._loop,
            args=(on_success, on_timeout),
            daemon=True
        ).start()

    def _loop(self, on_success, on_timeout):
        logger.info('In loop')

        self.window.events.loaded.wait()
        start = time.time()

        while not self._stop:
            time.sleep(self.pool_interval)
            elapsed = time.time() - start

            logger.info('in while')
            try:
                if self.detector.is_logged_in(self.window):
                    session = self.detector.extract_session(self.window)
                    if hasattr(self.detector, 'get_input_email'):
                        email = self.detector.get_input_email(self.window)
                        if email and session.get('account_name') in ('None', 'Unknown'):
                            logger.info(f'account name is: {email}')
                            session['account_name'] = email
                    logger.info(f'{hasattr(self.detector, 'get_input_email')}')
                    self.window.destroy()
                    on_success(session)
                    return
            except Exception as e:
                logger.error(e)
                raise

            if elapsed > self.timeout:
                on_timeout()
                return

    def _on_page_loaded(self):
        if hasattr(self.detector, 'inject_input'):
            self.detector.inject_input(self.window)
