const MAX_FILES = 3;
const MAX_FILE_SIZE = 5 * 1024 * 1024

let files = [];
let nextId = 1;
let submitted = false
let currentScreen = 'main_content.html';

const stage = document.getElementById('stage');

loadScreen('main_content.html').then();

const PLATFORM_CONFIG = {
    'facebook': {
        label: 'Facebook',
        iconClass: 'facebook-icon',
        iconSvg: `<svg viewBox="0 0 24 24" fill="#fff">
            <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.1 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12Z"/>
        </svg>`
    },
    'x.com': {
        label: 'X (Twitter)',
        iconClass: 'x-icon',
        iconSvg: `<svg viewBox="0 0 24 24" fill="#fff">
            <path d="M18.9 2H22l-7.6 8.7L23 22h-6.8l-5.3-6.9L4.8 22H2l8.1-9.3L1.4 2h7l4.8 6.3L18.9 2Zm-1.2 18h1.9L7.4 4H5.3l12.4 16Z"/>
        </svg>`
    },
    'telegram': {
        label: 'Telegram',
        iconClass: 'telegram-icon',
        iconSvg: `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" fill="fff"
                         id="telegram">
                        <path fill="#c8daea" d="M199 404c-11 0-10-4-13-14l-32-105 245-144"></path>
                        <path fill="#a9c9dd" d="M199 404c7 0 11-4 16-8l45-43-56-34"></path>
                        <path fill="#f6fbfe"
                              d="M204 319l135 99c14 9 26 4 30-14l55-258c5-22-9-32-24-25L79 245c-21 8-21 21-4 26l83 26 190-121c9-5 17-3 11 4"></path>
                    </svg>`
    }
};

function getPlatformIconSvg(platform) {
    return PLATFORM_CONFIG[platform]?.iconSvg || '';
}

function getPlatformIconClass(platform) {
    return PLATFORM_CONFIG[platform]?.iconClass || '';
}

function getPlatformLabel(platform) {
    return PLATFORM_CONFIG[platform]?.label || platform;
}


stage.addEventListener('click', (e) => {

    if (e.target.closest('.action-btn')) {
        actionBtnClicked();
        return;
    }

    if (e.target.closest('#uploadBtn')) {
        uploadBtnClicked();
        return;
    }

    if (e.target.closest('.file-tag-delete')) {
        removeFileClicked(e);
        return;
    }

    if (e.target.closest('.back-btn')) {
        const btn = e.target.closest('.back-btn');
        loadScreen(btn.dataset.back).then();
        return;
    }

    if (e.target.closest('.platform-card')) {
        const btn = e.target.closest('.platform-card');
        let platform = btn.dataset.platform;
        handlePlatformCardClick(platform).then();
        return;
    }

    if (e.target.closest('.account-btn')) {
        loadScreen('accounts.html').then();
        return;
    }
    if (e.target.closest('.add-account-btn')) {
        loadScreen('add_account.html').then();
    }

})

stage.addEventListener('change', (e) => {
    if (e.target.closest('#fileInput')) {
        fileInputChanged(e).then();
    }
})

async function initAccountsScreen() {
    console.log('initAccountsScreen called');

    const list = document.querySelector('.accounts-list');
    if (!list) return;

    const accounts = await callApi('get_connected_accounts');
    console.log(accounts)
    accounts.forEach(acc => {
        try {
            const account_html = renderAccountsList(acc);
            list.innerHTML += account_html;
            callApi('validate_account', acc.platform, acc.id).then(result => {
                updateAccountStatus(result.account_id, result.account_status);
            });
        } catch (err) {
            console.error(err)
        }
    });
}

function updateAccountStatus(id, status) {
    console.log(`in updateAccountStatus, ${status}, ${id}`)

    const row = document.querySelector(`.account-row[data-id="${id}"]`);
    if (!row) return;
    const badge = row.querySelector('.status-badge');
    badge.className = `status-badge status-${status === 'ok' ? 'connected' : 'error'}`;
    badge.innerHTML = `<span class="status-dot"></span> ${status === 'ok' ? 'Подключён' : 'Ошибка авторизации'}`;
}

function renderAccountsList(account) {
    console.log('in renderAccountsList');

    const {id, platform, name, status} = account;
    const isOk = status === 'ok';

    console.log(`${isOk}`)

    return `
        <div class="account-row" data-id="${id}" data-platform="${platform}">
            <div class="platform-icon ${getPlatformIconClass(platform)}">
                ${getPlatformIconSvg(platform)}
            </div>
            <div class="account-info">
                <span class="account-name">${escapeHtml(name)}</span>
                <span class="account-platform">${getPlatformLabel(platform)}</span>
            </div>
            <div class="status-badge status-${isOk ? 'connected' : 'error'}">
                <span class="status-dot"></span>
                ${isOk ? 'Подключён' : 'Ошибка авторизации'}
            </div>
        </div>
    `;
}


async function loadScreen(filePath) {
    const response = await fetch(filePath);
    document.getElementById('stage').innerHTML = await response.text();

    if (submitted === true) {
        enterSubmittedState().then();
    }

    if (filePath === 'main_content.html') {
        renderFileList();
        updateActionBtn();
    }

    if (filePath === 'accounts.html') {
        initAccountsScreen().then();
    }
}

function setupGlobalListeners() {
    window.addEventListener('login_success', (e) => {
        const {platform, account_id, account_name} = e.detail;
        showToast(`Вход выполнен: ${account_name || platform}`, 'connected');
    });

    window.addEventListener('login_error', (e) => {
        const {platform, message} = e.detail;
        showToast(`Ошибка входа (${platform}): ${message}`, 'error');
    });

    window.addEventListener('login_limit_reached', (e) => {
        showToast(`Максимум 2 аккаунта для ${e.detail.platform}`, 'warning');
    });
}

function actionBtnClicked() {
    if (files.length === 0) return;

    if (!submitted) {
        enterSubmittedState().then();
    } else {
        exitSubmittedState();
    }
}

function removeFileClicked(e) {
    if (submitted) return;

    const tag = e.target.closest('.file-tag');
    if (!tag) return;
    const id = Number(tag.dataset.id);
    removeFile(id);
}

function updateActionBtn() {
    const actionBtn = document.getElementById('actionBtn');
    const actionTooltip = document.getElementById('actionTooltip');

    const noFiles = files.length === 0;
    actionBtn.classList.toggle('is-disabled', noFiles);
    actionBtn.setAttribute('aria-disabled', String(noFiles));

    if (!submitted) {
        actionTooltip.textContent = noFiles ? 'Сначала загрузите файлы' : 'Отправить файлы';
    }
}

async function enterSubmittedState() {
    const uploadBtn = document.getElementById('uploadBtn');
    const card = document.getElementById('card');
    const headerBlock = document.getElementById('headerBlock');
    const actionBtn = document.getElementById('actionBtn');
    const actionTooltip = document.getElementById('actionTooltip');
    const progressList = document.getElementById('progressList');
    const wrapper = document.querySelector('.wrapper');

    submitted = true;

    stage.classList.add('submitted');
    headerBlock.classList.add('collapsed');
    progressList.classList.add('visible');

    requestAnimationFrame(() => {
        const progressHeight = progressList.scrollHeight;
        const shift = Math.min(progressHeight * 0.5, 160);

        card.style.transform = `translateY(${shift}px)`;
    });

    actionBtn.classList.add('stop-stage');
    uploadBtn.classList.add('is-disabled');
    card.classList.add('is-locked');
    actionTooltip.textContent = 'Остановить';

    setTimeout(() => {
        renderProgressList();
    }, 280);

    if (!files.length) return;

    try {
        const result = await callApi('process_files', files);
        console.log('Response from Python', result)
    } catch (err) {
        console.error('Send error in Python', err)
    }

}

function exitSubmittedState() {
    const uploadBtn = document.getElementById('uploadBtn');
    const card = document.getElementById('card');
    const headerBlock = document.getElementById('headerBlock');
    const actionBtn = document.getElementById('actionBtn');
    const actionTooltip = document.getElementById('actionTooltip');
    const progressList = document.getElementById('progressList');
    const wrapper = document.querySelector('.wrapper');

    submitted = false;

    wrapper.style.transform = '';
    stage.classList.remove('submitted');
    progressList.classList.remove('visible');

    actionBtn.classList.remove('stop-stage');

    uploadBtn.classList.remove('is-disabled');
    card.classList.remove('is-locked');
    actionTooltip.textContent = 'Отправить файлы';

    progressList.innerHTML = '';

    setTimeout(() => {
        headerBlock.classList.remove('collapsed');
    }, 280);

    updateUploadBtn();
}

function updateUploadBtn() {
    const uploadBtn = document.getElementById('uploadBtn');
    const isLimitReached = files.length >= MAX_FILES;
    uploadBtn.classList.toggle('is-disabled', isLimitReached);
    uploadBtn.setAttribute('aria-disabled', String(isLimitReached));
}

function uploadBtnClicked() {
    const fileInput = document.getElementById('fileInput');
    if (files.length >= MAX_FILES) return;
    fileInput.click();
}

async function fileInputChanged(e) {
    const fileInput = document.getElementById('fileInput');
    const selected = Array.from(e.target.files);

    if (!selected.length) return;

    const availableSlots = MAX_FILES - files.length;
    const toAdd = selected.slice(0, availableSlots);

    for (const file of toAdd) {
        if (!isValidFile(file)) {
            showToast(`Файл "${file.name}" имеет недопустимый формат`, 'error');
            continue;
        }

        if (file.size > MAX_FILE_SIZE) {
            showToast(`Файл "${file.name}" превышает лимит ${formatBytes(MAX_FILE_SIZE)} (размер: ${formatBytes(file.size)})`, 'warning');
            continue;
        }

        try {
            const content = await file.text();
            files.push({id: nextId++, name: file.name, content});
            showToast(`Файл "${file.name}" успешно загружен`, 'success');
            updateActionBtn();
        } catch (err) {
            console.log(`Error reading file ${file.name}:`, err);
        }
    }

    renderFileList();
    fileInput.value = '';
}

function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} Б`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function isValidFile(file) {
    const validExtensions = ['.txt'];
    return validExtensions.some(ext =>
        file.name.toLowerCase().endsWith(ext)
    );
}

function removeFile(id) {
    files = files.filter((f) => f.id !== id);
    renderFileList();
    updateActionBtn();
}

function renderProgressList() {
    const progressList = document.getElementById('progressList');

    progressList.innerHTML = files.map(f => `
        <div class="progress-item" data-id="${f.id}">
            <span class="progress-item-name">${f.name}</span>
            <div class="progress-bar-track">
                <div class="progress-bar-fill" style="width: 0%"></div>
            </div>
            <span class="progress-percent">0%</span>
        </div>
    `).join('');
}

function renderFileList() {
    const fileListEl = document.getElementById('fileList');
    fileListEl.innerHTML = '';

    files.forEach((f) => {
        const item = document.createElement('div');
        item.className = 'file-tag';
        item.dataset.id = f.id;

        const fileName = document.createElement('span');
        fileName.textContent = f.name;
        fileName.className = 'file-tag-name';

        const removeBtn = document.createElement('button');
        removeBtn.className = 'file-tag-delete';
        removeBtn.title = 'Удалить';
        removeBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke-width="2.5" stroke-linecap="round"
                 stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
        `;

        item.appendChild(fileName);
        item.appendChild(removeBtn);

        fileListEl.appendChild(item);
    });

    updateUploadBtn();
}

function showToast(message, type = 'warning', duration = 3000) {
    const container = document.getElementById('toast-container');

    const toast = document.createElement('div')
    toast.className = `toast toast-${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.add('show');
    });

    setTimeout(() => {
        toast.classList.remove('show');
        toast.addEventListener('transitionend', () => toast.remove(), {once: true});
    }, duration)
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

async function handlePlatformCardClick(platform) {
    const accounts = await callApi('get_connected_accounts');
    const countForPlatform = accounts.filter(a => a.platform === platform).length;

    if (countForPlatform >= 2) {
        showToast(`Уже подключено максимум аккаунтов для ${platform}`, 'warning');
        return;
    }

    await callApi('login', platform);
}

function whenApiReady(callback) {
    setupGlobalListeners();

    if (window.pywebview && window.pywebview.api) {
        callback();
    } else {
        window.addEventListener("pywebviewready", callback, {once: true})
    }
}

function callApi(methodName, ...args) {
    return new Promise((resolve, reject) => {
        whenApiReady(async () => {
            try {
                const result = await window.pywebview.api[methodName](...args);
                resolve(result);
            } catch (err) {
                reject(err);
            }
        })
    })
}
