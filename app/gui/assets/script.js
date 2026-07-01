function whenApiReady(callback) {
    if (window.pywebview && window.pywebview.api) {
        callback();
    } else {
        window.addEventListener("pywebviewready", callback, { once: true })
    }
}


const uploadBtn = document.getElementById('uploadBtn')
const fileInput = document.getElementById('fileInput')
const fileListEl = document.getElementById('fileList')

const MAX_FILES = 3;

let files = [];
let nextId = 1;


function updateUploadBtn() {
    const isLimitReached = files.length >= MAX_FILES;
    uploadBtn.classList.toggle('is-disabled', isLimitReached);
    uploadBtn.setAttribute('aria-disabled', String(isLimitReached));
}

uploadBtn.addEventListener('click', () => {
    if (files.length >= MAX_FILES) return;
    fileInput.click()
});

fileInput.addEventListener('change', async (e) => {
    const selected = Array.from(e.target.files);

    if (!selected.length) return;

    for (const file of selected) {
        try {
            const content = await file.text()
            files.push({id: nextId++, name: file.name, content});
        } catch (err) {
            console.log(`Error reading file ${file.name}:`, err)
        }
    }

    render();
    fileInput.value = '';
})


function removeFile(id) {
    files = files.filter((f) => f.id !== id);
    render();
}


function render() {
    fileListEl.innerHTML = '';

    files.forEach((f) => {
        const item = document.createElement('div');
        item.className = 'file-tag';

        const fileName = document.createElement('span');
        fileName.textContent = f.name;
        fileName.className ='file-tag-name';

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

    updateUploadBtn();
}

