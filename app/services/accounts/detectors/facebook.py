import http.cookies
import json

from loguru import logger
from curl_cffi import requests as curl_requests

from app.services.accounts.detectors.base import LoginDetector


class FacebookDetector(LoginDetector):
    name = 'facebook'
    login_url = 'https://www.facebook.com/login'

    def is_logged_in(self, window) -> bool:
        cookies = window.get_cookies()

        has_c_user = any(
            isinstance(c, http.cookies.SimpleCookie) and 'c_user' in c
            for c in cookies
        )

        if not has_c_user:
            return False
        return True

    def extract_session(self, window) -> dict:
        cookies = window.get_cookies()
        session_cookies = {}
        for c in cookies:
            if isinstance(c, http.cookies.SimpleCookie):
                for k, m in c.items():
                    session_cookies[k] = m.value
        return {
            'cookies': session_cookies,
            'account_name': 'Unknown'
        }

    def inject_input(self, window):
        window.evaluate_js('''
            (function() {
                window.__emailInput = null;
                
                function attachListener() {
                    const input = document.querySelector('input[name="email"]');
                    if (input && !input.__listenerAttached) {
                        input.__listenerAttached = true;
                        input.addEventListener('input', (e) => {
                            window.__emailInput = e.target.value;
                        });
                    }
                }
                attachListener();
                
                const observer = new MutationObserver(attachListener);
                observer.observe(document.body, { childList: true, subtree: true });
            })()
        ''')

    def get_input_email(self, window):
        result = window.evaluate_js('window.__emailInput')
        return result if result else None

    def probe_session_live(self, session_data: dict) -> bool:
        cookies = session_data.get('cookies', {})
        if 'c_user' not in cookies:
            return False

        try:
            response = curl_requests.get(
                'https://m.facebook.com/me',
                cookies=cookies,
                impersonate='chrome124',
                allow_redirects=True,
                timeout=20
            )

        except curl_requests.RequestsError as e:
            logger.error(e)
            return False

        if response.status_code == 200:
            return True

        if response.status_code in (301, 302, 303):
            location = response.headers.get('Location', '')
            if '/login' in location or 'checkpoint' in location:
                return False
            return True
        return False


if __name__ == '__main__':
    cookies = {
        "fr": "03bu4Ao0JQM2kmtKo.AWdEy0VPnnEPGTqD6-DXjq0p29p-2XVA9jyNAGdiedwyaf9vOAE.BqT4_B..AAA.0.0.BqT5A2.AWdj8hO0QfDrFsx-LFBSAHVja3A",
        "wd": "486x613",
        "datr": "wY9PakAIuoAwk__52s-RTRJV",
        "sb": "wY9PaqFFRiYLX9mK7AqrrrhC",
        "xs": "47%3AYn6hcd5-qcjB9A%3A2%3A1783599159%3A-1%3A-1",
        "c_user": "61591445396392",
        "dpr": "1.5"
    }

    response = curl_requests.get(
        'https://m.facebook.com/groups/',
        impersonate='chrome124'
    )

    print(response.status_code)
