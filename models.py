# models.py
from dataclasses import dataclass
from typing import List, Dict
from datetime import datetime

@dataclass
class ArticleData:
    """기사 데이터 구조"""
    url: str
    title: str
    main_text: str
    image_paths: List[str] = None
    video_paths: List[str] = None
    ocr_texts: Dict[str, str] = None
    whisper_texts: Dict[str, str] = None
    
    gemini_summary: str = ""
    outlet: str = ""
    date: str = ""
    source_url: str = ""
    scraped_at: str = ""
    
    def __post_init__(self):
        if self.image_paths is None:
            self.image_paths = []
        if self.video_paths is None:
            self.video_paths = []
        if self.ocr_texts is None:
            self.ocr_texts = {}
        if self.whisper_texts is None:
            self.whisper_texts = {}
        if not self.scraped_at:
            self.scraped_at = datetime.now().isoformat()