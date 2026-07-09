from abc import ABC, abstractmethod

class LoginDetector(ABC):
    name = 'base'
    login_url = ''

    @abstractmethod
    def is_logged_in(self, window) -> bool:
        pass

    @abstractmethod
    def extract_session(self, window) -> dict:
        pass

    @abstractmethod
    def probe_session_live(self, session_data: dict) -> bool:
        pass
