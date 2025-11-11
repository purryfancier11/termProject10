//main.js
document.addEventListener('DOMContentLoaded', () => {
    const statusArea = document.getElementById('status-area');
    const statusText = document.getElementById('status-text');
    const progressLog = document.getElementById('progress-log');
    const resultArea = document.getElementById('result-area');
    const newsListArea = document.getElementById('news-list-area');
    const newsList = document.getElementById('news-list');
    let statusInterval;

    document.querySelectorAll('.media-btn').forEach(button => {
        button.addEventListener('click', () => {
            const media = button.dataset.media;
            fetchNewsList(media);
        });
    });

    const fetchNewsList = async (media) => {
        newsListArea.classList.remove('d-none');
        newsList.innerHTML = `<div class="p-3 text-center"><span class="spinner-border spinner-border-sm"></span> <strong>${media.toUpperCase()}</strong>의 최신 뉴스를 가져오는 중...</div>`;
        resultArea.innerHTML = '';
        
        try {
            const response = await fetch('/get-news-list', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ media })
            });
            const data = await response.json();
            if (data.error) throw new Error(data.error);

            renderNewsList(data.articles, media);
        } catch (error) {
            newsList.innerHTML = `<div class="list-group-item list-group-item-danger">뉴스 목록 로딩 실패: ${error.message}</div>`;
        }
    };

    const renderNewsList = (articles, media) => {
        if (articles.length === 0) {
             newsList.innerHTML = `<div class="list-group-item">표시할 뉴스가 없습니다.</div>`;
             return;
        }
        // ⭐ data-thumbnail-url 속성 추가
        newsList.innerHTML = articles.map(article => `
            <a href="#" class="list-group-item list-group-item-action news-item" 
            data-url="${article.url}" 
            data-media="${media}"
            data-thumbnail-url="${article.thumbnail_url || ''}">
                ${article.title}
            </a>
        `).join('');

        document.querySelectorAll('.news-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                document.querySelectorAll('.news-item').forEach(i => i.classList.remove('active'));
                item.classList.add('active');

                // ⭐ 썸네일 URL 추출 및 전달
                const thumbnailUrl = item.dataset.thumbnailUrl;
                startAnalysis(item.dataset.url, item.dataset.media, thumbnailUrl);
            });
        });
    };

    const startAnalysis = async (url, media, thumbnailUrl) => {
        if (statusInterval) clearInterval(statusInterval);
        
        statusArea.classList.remove('d-none');
        progressLog.innerHTML = '';
        resultArea.innerHTML = '';

        // ⭐ 토글 스위치 상태 읽기
        const enableOCR = document.getElementById('toggle-ocr').checked;
        const enableWhisper = document.getElementById('toggle-whisper').checked;

        try {
            const response = await fetch('/start-analysis', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    url, 
                    media,
                    thumbnail_url: thumbnailUrl,
                    enable_ocr: enableOCR,         // ⭐ 추가
                    enable_whisper: enableWhisper  // ⭐ 추가
                })
            });
            const data = await response.json();
            if (data.error) throw new Error(data.error);
            
            statusInterval = setInterval(checkStatus, 1500);
        } catch (error) {
            showError(error.message);
        }
    };

    const checkStatus = async () => {
        try {
            const response = await fetch('/get-status');
            const data = await response.json();

            statusText.textContent = data.progress[data.progress.length - 1] || '분석 중...';
            progressLog.innerHTML = data.progress.map(log => `<li class="list-group-item py-1">${log}</li>`).join('');

            if (!data.is_running) {
                clearInterval(statusInterval);
                if (data.result && !data.result.error) {
                    renderResults(data.result);
                } else {
                    showError(data.result?.error || '알 수 없는 오류 발생');
                }
            }
        } catch(e) {
            clearInterval(statusInterval);
            showError('서버와 연결이 끊겼습니다.');
        }
    };

    const renderResults = (result) => {
        statusArea.classList.add('d-none');
        let imageHTML = Object.entries(result.ocr_texts).map(([filename, text]) => `
            <div class="col-md-4 mb-3">
                <div class="card h-100">
                    <img src="/downloads/${filename}" class="card-img-top">
                    <div class="card-body"><h6 class="card-subtitle mb-2 text-muted">OCR 결과</h6><p class="card-text small">${text || '<i>텍스트 없음</i>'}</p></div>
                </div>
            </div>`).join('');
        let videoHTML = Object.entries(result.whisper_texts).map(([filename, text]) => `
            <div class="col-md-6 mb-3">
                <div class="card h-100">
                    <video controls class="card-img-top"><source src="/downloads/${filename}"></video>
                    <div class="card-body"><h6 class="card-subtitle mb-2 text-muted">음성인식 결과</h6><p class="card-text small">${text || '<i>음성 없음</i>'}</p></div>
                </div>
            </div>`).join('');

        resultArea.innerHTML = `
            <h2 class="mb-3">${result.title}</h2>
            <div class="card mb-4"><div class="card-header"><h4>🤖 Gemini AI 종합 브리핑</h4></div><div class="card-body"><pre>${result.gemini_summary}</pre></div></div>
            <div class="card"><div class="card-header"><h4>📊 소스 데이터 분석</h4></div><div class="card-body">
                <h5 class="mt-2">기사 원문</h5><p class="text-muted small">${result.main_text.substring(0, 500)}...</p><hr>
                <h5 class="mt-3">이미지 분석 (${Object.keys(result.ocr_texts).length}개)</h5><div class="row">${imageHTML || '<p class="text-muted">분석할 이미지가 없습니다.</p>'}</div><hr>
                <h5 class="mt-3">비디오 분석 (${Object.keys(result.whisper_texts).length}개)</h5><div class="row">${videoHTML || '<p class="text-muted">분석할 비디오가 없습니다.</p>'}</div>
            </div></div>`;
    };

    const showError = (message) => {
        statusArea.classList.add('d-none');
        resultArea.innerHTML = `<div class="alert alert-danger">${message}</div>`;
    };

    // ⭐⭐⭐ 검색 기능 관련 코드 시작 (여기에 추가) ⭐⭐⭐

    const searchQuery = document.getElementById('search-query');
    const startDate = document.getElementById('start-date');
    const endDate = document.getElementById('end-date');
    const searchButton = document.getElementById('search-button');

    // 검색 버튼 클릭 이벤트
    searchButton.addEventListener('click', () => {
        const query = searchQuery.value.trim();
        // 날짜 포맷을 YYYY-MM-DD 에서 YYYYMMDD로 변경
        const startDateValue = startDate.value ? startDate.value.replace(/-/g, '') : null;
        const endDateValue = endDate.value ? endDate.value.replace(/-/g, '') : null;

        // 선택된 언론사 찾기 (활성화된 버튼 기준)
        const selectedMediaBtn = document.querySelector('.media-btn.btn-primary');
        const media = selectedMediaBtn ? selectedMediaBtn.dataset.media : 'kbs';

        if (!query && !startDateValue && !endDateValue) {
            alert('검색어 또는 날짜를 하나 이상 입력해주세요.');
            return;
        }

        // 백엔드의 /search-news API 호출
        fetchNewsBySearch(media, query, startDateValue, endDateValue);
    });

    // 검색 API를 호출하는 함수
    async function fetchNewsBySearch(media, query, startDate, endDate) {
        newsListArea.classList.remove('d-none');
        newsList.innerHTML = `<div class="p-3 text-center"><span class="spinner-border spinner-border-sm"></span> <strong>${query || '기간'}</strong> 검색 중...</div>`;
        resultArea.innerHTML = ''; // 이전 분석 결과 지우기

        try {
            const response = await fetch('/search-news', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    media: media,
                    query: query,
                    startDate: startDate,
                    endDate: endDate
                })
            });

            const data = await response.json();
            if (data.error) throw new Error(data.error);

            // 기존 renderNewsList 함수를 재활용하여 결과 표시
            renderNewsList(data.articles, media);
            
        } catch (error) {
            newsList.innerHTML = `<div class="list-group-item list-group-item-danger">검색 실패: ${error.message}</div>`;
        }
    }

    // ⭐⭐⭐ 검색 기능 관련 코드 끝 ⭐⭐⭐

});