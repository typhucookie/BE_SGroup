document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const statusBadge = document.getElementById('server-status-badge');
  const r2ModeVal = document.getElementById('r2-mode-val');
  const r2BucketVal = document.getElementById('r2-bucket-val');

  // Tabs
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      tabBtns.forEach((b) => b.classList.remove('active'));
      tabPanes.forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      const targetPane = document.getElementById(tabId);
      if (targetPane) targetPane.classList.add('active');

      if (tabId === 'tab-gallery') {
        loadFiles();
      }
    });
  });

  // Check Server Health
  async function checkHealth() {
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        const data = await res.json();
        statusBadge.textContent = '● Kết nối máy chủ OK';
        statusBadge.classList.add('online');
        r2ModeVal.textContent = data.r2Config.mode === 'CLOUDFLARE_R2_LIVE' ? 'Cloudflare R2 (Live)' : 'Mock S3 Local';
        r2BucketVal.textContent = data.r2Config.bucketName || 'chưa đặt';
      } else {
        statusBadge.textContent = 'Máy chủ phản hồi lỗi';
      }
    } catch {
      statusBadge.textContent = 'Chưa kết nối máy chủ';
    }
  }
  checkHealth();

  // Helper format bytes
  function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  // ==========================================
  // 1. Single Image Upload
  // ==========================================
  const singleImageInput = document.getElementById('single-image-input');
  const imageDropzone = document.getElementById('image-dropzone');
  const imageDropzoneContent = document.getElementById('image-dropzone-content');
  const imagePreviewBox = document.getElementById('image-preview-box');
  const imagePreview = document.getElementById('image-preview');
  const imagePreviewName = document.getElementById('image-preview-name');
  const imagePreviewSize = document.getElementById('image-preview-size');
  const btnRemoveImage = document.getElementById('btn-remove-image');
  const btnSubmitSingle = document.getElementById('btn-submit-single');
  const singleResult = document.getElementById('single-result');
  const singleImageForm = document.getElementById('single-image-form');

  let selectedImageFile = null;

  function handleImageSelected(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Vui lòng chọn file hình ảnh!');
      return;
    }
    selectedImageFile = file;
    imagePreview.src = URL.createObjectURL(file);
    imagePreviewName.textContent = file.name;
    imagePreviewSize.textContent = formatBytes(file.size);

    imageDropzoneContent.classList.add('hidden');
    imagePreviewBox.classList.remove('hidden');
    btnSubmitSingle.disabled = false;
  }

  singleImageInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      handleImageSelected(e.target.files[0]);
    }
  });

  btnRemoveImage.addEventListener('click', (e) => {
    e.stopPropagation();
    selectedImageFile = null;
    singleImageInput.value = '';
    imagePreview.src = '';
    imageDropzoneContent.classList.remove('hidden');
    imagePreviewBox.classList.add('hidden');
    btnSubmitSingle.disabled = true;
  });

  singleImageForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedImageFile) return;

    btnSubmitSingle.disabled = true;
    btnSubmitSingle.innerHTML = '<span>⏳ Đang upload lên Cloudflare R2...</span>';
    singleResult.className = 'result-box hidden';

    const formData = new FormData();
    formData.append('file', selectedImageFile);
    formData.append('folder', document.getElementById('single-image-folder').value || 'images');
    const category = document.getElementById('single-image-category').value;
    if (category) formData.append('category', category);

    try {
      const res = await fetch('/api/upload/image', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();

      if (res.ok && data.success) {
        singleResult.className = 'result-box success';
        singleResult.innerHTML = `
          <strong>✅ Upload thành công!</strong><br>
          - <strong>Tên file:</strong> ${data.data.originalName}<br>
          - <strong>R2 Key:</strong> <code>${data.data.storedKey}</code><br>
          - <strong>Kích thước:</strong> ${formatBytes(data.data.fileSize)}<br>
          - <strong>HTTPS Public URL:</strong> <a href="${data.data.publicUrl}" target="_blank" rel="noopener noreferrer">${data.data.publicUrl}</a>
        `;
      } else {
        singleResult.className = 'result-box error';
        singleResult.innerHTML = `<strong>❌ Lỗi:</strong> ${data.message || 'Không thể upload ảnh.'}`;
      }
    } catch (err) {
      singleResult.className = 'result-box error';
      singleResult.innerHTML = `<strong>❌ Lỗi kết nối:</strong> ${err.message}`;
    } finally {
      btnSubmitSingle.disabled = false;
      btnSubmitSingle.innerHTML = '<span>🚀 Bắt đầu Upload Ảnh</span>';
    }
  });

  // ==========================================
  // 2. Multiple Documents Upload (Max 5 files)
  // ==========================================
  const multiDocInput = document.getElementById('multi-doc-input');
  const multiSelectedList = document.getElementById('multi-selected-list');
  const selectedFilesUl = document.getElementById('selected-files-ul');
  const multiFileCountBadge = document.getElementById('multi-file-count');
  const btnSubmitMulti = document.getElementById('btn-submit-multi');
  const multiResult = document.getElementById('multi-result');
  const multiDocForm = document.getElementById('multi-doc-form');

  let selectedDocs = [];

  function updateDocsUI() {
    selectedFilesUl.innerHTML = '';
    multiFileCountBadge.textContent = `${selectedDocs.length}/5 Files`;

    if (selectedDocs.length > 0) {
      multiSelectedList.classList.remove('hidden');
      btnSubmitMulti.disabled = false;

      selectedDocs.forEach((file, index) => {
        const li = document.createElement('li');
        li.innerHTML = `
          <span>📄 <strong>${file.name}</strong> (${formatBytes(file.size)})</span>
          <button type="button" class="btn-remove" data-index="${index}">✕</button>
        `;
        selectedFilesUl.appendChild(li);
      });

      // Remove single item handler
      selectedFilesUl.querySelectorAll('.btn-remove').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          const idx = parseInt(btn.getAttribute('data-index'), 10);
          selectedDocs.splice(idx, 1);
          updateDocsUI();
        });
      });
    } else {
      multiSelectedList.classList.add('hidden');
      btnSubmitMulti.disabled = true;
    }
  }

  multiDocInput.addEventListener('change', (e) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      if (selectedDocs.length + newFiles.length > 5) {
        alert('Chỉ được chọn tối đa 5 file tài liệu!');
        return;
      }
      selectedDocs = [...selectedDocs, ...newFiles].slice(0, 5);
      updateDocsUI();
    }
  });

  multiDocForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (selectedDocs.length === 0) return;
    if (selectedDocs.length > 5) {
      alert('Vượt quá 5 file tài liệu.');
      return;
    }

    btnSubmitMulti.disabled = true;
    btnSubmitMulti.innerHTML = `<span>⏳ Đang upload song song ${selectedDocs.length} tài liệu lên R2...</span>`;
    multiResult.className = 'result-box hidden';

    const formData = new FormData();
    selectedDocs.forEach((file) => {
      formData.append('files', file);
    });
    formData.append('folder', document.getElementById('multi-doc-folder').value || 'documents');
    const category = document.getElementById('multi-doc-category').value;
    if (category) formData.append('category', category);

    try {
      const res = await fetch('/api/upload/documents', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();

      if (res.ok && data.success) {
        multiResult.className = 'result-box success';
        let itemsHtml = data.data
          .map(
            (item) => `
          <li>
            📄 <strong>${item.originalName}</strong> (${formatBytes(item.fileSize)})<br>
            URL: <a href="${item.publicUrl}" target="_blank" rel="noopener noreferrer">${item.publicUrl}</a>
          </li>
        `
          )
          .join('');

        multiResult.innerHTML = `
          <strong>✅ ${data.message}</strong>
          <ul style="margin-top: 8px; padding-left: 18px; display: flex; flex-direction: column; gap: 8px;">
            ${itemsHtml}
          </ul>
        `;
        selectedDocs = [];
        updateDocsUI();
      } else {
        multiResult.className = 'result-box error';
        multiResult.innerHTML = `<strong>❌ Lỗi:</strong> ${data.message || 'Upload thất bại.'}`;
      }
    } catch (err) {
      multiResult.className = 'result-box error';
      multiResult.innerHTML = `<strong>❌ Lỗi kết nối:</strong> ${err.message}`;
    } finally {
      btnSubmitMulti.disabled = false;
      btnSubmitMulti.innerHTML = '<span>🚀 Bắt đầu Upload (Tối đa 5 files)</span>';
    }
  });

  // ==========================================
  // 3. Presigned URL Direct Upload
  // ==========================================
  const presignedFileInput = document.getElementById('presigned-file-input');
  const presignedChosenInfo = document.getElementById('presigned-chosen-info');
  const btnSubmitPresigned = document.getElementById('btn-submit-presigned');
  const presignedStepsContainer = document.getElementById('presigned-steps-container');
  const presignedResult = document.getElementById('presigned-result');
  const presignedForm = document.getElementById('presigned-form');

  let presignedSelectedFile = null;

  presignedFileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      presignedSelectedFile = e.target.files[0];
      presignedChosenInfo.textContent = `Đã chọn: ${presignedSelectedFile.name} (${formatBytes(presignedSelectedFile.size)})`;
      btnSubmitPresigned.disabled = false;
    }
  });

  presignedForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!presignedSelectedFile) return;

    btnSubmitPresigned.disabled = true;
    presignedStepsContainer.classList.remove('hidden');
    presignedResult.className = 'result-box hidden';

    const step1 = document.getElementById('p-step-1');
    const step2 = document.getElementById('p-step-2');
    const step3 = document.getElementById('p-step-3');

    // Reset steps
    [step1, step2, step3].forEach((s) => (s.className = 'step-item'));

    try {
      // Step 1: Request Presigned URL
      step1.classList.add('active');
      const folder = document.getElementById('presigned-folder').value || 'presigned';
      const expiresIn = Number(document.getElementById('presigned-expires').value) || 3600;

      const preRes = await fetch('/api/upload/presigned-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: presignedSelectedFile.name,
          mimeType: presignedSelectedFile.type || 'application/octet-stream',
          fileSize: presignedSelectedFile.size,
          folder,
          expiresIn,
        }),
      });

      const preData = await preRes.json();
      if (!preRes.ok || !preData.success) {
        throw new Error(preData.message || 'Không thể tạo Presigned URL.');
      }

      step1.classList.remove('active');
      step1.classList.add('done');
      step1.querySelector('.step-status').textContent = '✅';

      // Step 2: PUT direct to Cloudflare R2
      step2.classList.add('active');
      const uploadUrl = preData.data.uploadUrl;
      const storedKey = preData.data.storedKey;
      const publicUrl = preData.data.publicUrl;

      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': presignedSelectedFile.type || 'application/octet-stream',
        },
        body: presignedSelectedFile,
      });

      if (!putRes.ok) {
        throw new Error(`Upload trực tiếp lên R2 thất bại với HTTP status: ${putRes.status}`);
      }

      step2.classList.remove('active');
      step2.classList.add('done');
      step2.querySelector('.step-status').textContent = '✅';

      // Step 3: Confirm and save to DB
      step3.classList.add('active');
      const confirmRes = await fetch('/api/upload/confirm-presigned', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalName: presignedSelectedFile.name,
          storedKey,
          fileType: presignedSelectedFile.type.startsWith('image/') ? 'image' : 'document',
          mimeType: presignedSelectedFile.type || 'application/octet-stream',
          fileSize: presignedSelectedFile.size,
          publicUrl,
        }),
      });

      const confirmData = await confirmRes.json();
      if (!confirmRes.ok || !confirmData.success) {
        throw new Error(confirmData.message || 'Không thể xác nhận lưu thông tin file vào Database.');
      }

      step3.classList.remove('active');
      step3.classList.add('done');
      step3.querySelector('.step-status').textContent = '✅';

      presignedResult.className = 'result-box success';
      presignedResult.innerHTML = `
        <strong>⚡ Direct Presigned Upload thành công!</strong><br>
        - <strong>Original Name:</strong> ${confirmData.data.originalName}<br>
        - <strong>R2 Key:</strong> <code>${confirmData.data.storedKey}</code><br>
        - <strong>Public HTTPS:</strong> <a href="${confirmData.data.publicUrl}" target="_blank" rel="noopener noreferrer">${confirmData.data.publicUrl}</a>
      `;
    } catch (err) {
      presignedResult.className = 'result-box error';
      presignedResult.innerHTML = `<strong>❌ Lỗi luồng Presigned:</strong> ${err.message}`;
    } finally {
      btnSubmitPresigned.disabled = false;
    }
  });

  // ==========================================
  // 4. Database Records Explorer
  // ==========================================
  const filesTbody = document.getElementById('files-tbody');
  const filterFileType = document.getElementById('filter-file-type');
  const btnRefreshFiles = document.getElementById('btn-refresh-files');

  async function loadFiles() {
    filesTbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted">Đang tải danh sách file từ Database...</td></tr>`;
    try {
      const type = filterFileType.value;
      const url = type ? `/api/files?fileType=${encodeURIComponent(type)}` : `/api/files`;
      const res = await fetch(url);
      const data = await res.json();

      if (res.ok && data.success) {
        if (!data.data || data.data.length === 0) {
          filesTbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted">Chưa có bản ghi file nào trong Database.</td></tr>`;
          return;
        }

        filesTbody.innerHTML = '';
        data.data.forEach((file) => {
          const tr = document.createElement('tr');
          const isImg = file.fileType === 'image';
          const badgeClass = isImg ? 'badge-image' : 'badge-doc';
          const dateStr = new Date(file.createdAt).toLocaleString('vi-VN');

          tr.innerHTML = `
            <td>
              <strong>${file.originalName}</strong>
              <div style="font-size: 0.75rem; color: var(--text-muted);">Key: ${file.storedKey}</div>
            </td>
            <td><span class="badge-tag ${badgeClass}">${file.fileType}</span></td>
            <td>${formatBytes(file.fileSize)}</td>
            <td><code>${file.uploadMethod}</code></td>
            <td><a href="${file.publicUrl}" target="_blank" rel="noopener noreferrer" style="color: var(--accent-cyan); font-size: 0.8rem;">Xem file</a></td>
            <td style="font-size: 0.8rem; color: var(--text-muted);">${dateStr}</td>
            <td>
              <button class="btn-remove btn-delete-file" data-id="${file.id}">Xóa</button>
            </td>
          `;
          filesTbody.appendChild(tr);
        });

        // Attach delete events
        filesTbody.querySelectorAll('.btn-delete-file').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-id');
            if (confirm('Bạn có chắc chắn muốn xóa file này khỏi Cloudflare R2 và Database?')) {
              try {
                const delRes = await fetch(`/api/files/${id}`, { method: 'DELETE' });
                const delData = await delRes.json();
                if (delRes.ok && delData.success) {
                  alert('Đã xóa file thành công!');
                  loadFiles();
                } else {
                  alert(`Lỗi: ${delData.message}`);
                }
              } catch (err) {
                alert(`Lỗi: ${err.message}`);
              }
            }
          });
        });
      } else {
        filesTbody.innerHTML = `<tr><td colspan="7" class="text-center" style="color: var(--accent-red)">Lỗi: ${data.message}</td></tr>`;
      }
    } catch (err) {
      filesTbody.innerHTML = `<tr><td colspan="7" class="text-center" style="color: var(--accent-red)">Lỗi kết nối: ${err.message}</td></tr>`;
    }
  }

  filterFileType.addEventListener('change', loadFiles);
  btnRefreshFiles.addEventListener('click', loadFiles);
});
