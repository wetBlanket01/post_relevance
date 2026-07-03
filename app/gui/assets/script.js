const MAX_FILES = 3;
const MAX_FILE_SIZE = 5 * 1024 * 1024

let files = [];
let nextId = 1;
let submitted = false

const uploadBtn = document.getElementById('uploadBtn');
const fileInput = document.getElementById('fileInput');
const fileListEl = document.getElementById('fileList');
const card = document.getElementById('card');

const stage = document.getElementById('stage');
const headerBlock = document.getElementById('headerBlock');
const actionBtn = document.getElementById('actionBtn');
const actionTooltip = document.getElementById('actionTooltip');

const progressList = document.getElementById('progressList');
const wrapper = document.querySelector('.wrapper');


actionBtn.addEventListener('click', () => {
    if (files.length === 0) return;

    if (!submitted) {
        enterSubmittedState();
    } else {
        exitSubmittedState();
    }
})


document.getElementById('fileList').addEventListener('click', (e) => {
    if (submitted) return;

    if (e.target.closest('.file-tag-delete')) {
        const id = Number(e.target.closest('.file-tag-delete').dataset.id);
        removeFile(id);
    }
})

function updateActionBtn() {
    const noFiles = files.length === 0;
    actionBtn.classList.toggle('is-disabled', noFiles);
    actionBtn.setAttribute('aria-disabled', String(noFiles));

    if (!submitted) {
        actionTooltip.textContent = noFiles ? 'Сначала загрузите файлы' : 'Отправить файлы';
    }
}

function enterSubmittedState() {
    submitted = true;

    stage.classList.add('submitted');
    headerBlock.classList.add('collapsed');
    progressList.classList.add('visible');

    requestAnimationFrame(() => {
        const progressHeight = progressList.scrollHeight;
        const shift = Math.min(progressHeight * 0.5, 160);

        wrapper.style.transform = `translateY(${shift}px)`;
    });

    actionBtn.classList.add('stop-stage');
    uploadBtn.classList.add('is-disabled');
    card.classList.add('is-locked');
    actionTooltip.textContent = 'Остановить';

    setTimeout(() => {
        renderProgressList();
    }, 280);
}

function exitSubmittedState() {
    submitted = false;

    wrapper.style.transform = '';
    stage.classList.remove('submitted');
    progressList.classList.remove('visible')

    actionBtn.classList.remove('stop-stage');

    uploadBtn.classList.remove('is-disabled');
    card.classList.remove('is-locked');
    actionTooltip.textContent = 'Отправить файлы';

    progressList.innerHTML = '';

    setTimeout(() => {
        headerBlock.classList.remove('collapsed');
    }, 280);
}

function updateUploadBtn() {
    const isLimitReached = files.length >= MAX_FILES;
    uploadBtn.classList.toggle('is-disabled', isLimitReached);
    uploadBtn.setAttribute('aria-disabled', String(isLimitReached));
}

uploadBtn.addEventListener('click', () => {
    if (files.length >= MAX_FILES) return;
    fileInput.click();
});

fileInput.addEventListener('change', async (e) => {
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
})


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
    const item = document.querySelector(`.file-tag[data-id="${id}"]`);

    if (item) {
        item.classList.remove('show');
        item.addEventListener('transitionend', () => {
            files = files.filter((f) => f.id !== id);
            renderFileList();
            updateActionBtn();
        }, { once: true });
    } else {
        files = files.filter((f) => f.id !== id);
        renderFileList();
        updateActionBtn();
    }
}

function renderProgressList() {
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
        removeBtn.id = 'fileTagDelete';
        removeBtn.title = 'Удалить';
        removeBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke-width="2.5" stroke-linecap="round"
                 stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
        `;

        removeBtn.addEventListener('click', () => removeFile(f.id));

        item.appendChild(fileName);
        item.appendChild(removeBtn);

        fileListEl.appendChild(item);
    });
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            document.querySelectorAll('.file-tag').forEach(el => el.classList.add('show'));
        });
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

function whenApiReady(callback) {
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

document.querySelector('.submit-btn').addEventListener('click', async () => {
    if (!files.length) return;

    try {
        const result = await callApi('process_files', files);
        console.log('Response from Python', result)
    } catch (err) {
        console.error('Send error in Python', err)
    }
})
