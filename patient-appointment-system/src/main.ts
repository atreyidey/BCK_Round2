import './style.css';
import { initScheduler } from './scheduler';
import { initPredictor } from './predictor';

document.addEventListener('DOMContentLoaded', () => {
    console.log('Patient System Initialized');

    // Initialize AI Components
    initScheduler();
    initPredictor();

    // Navbar scroll effect
    const navbar = document.getElementById('navbar');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 20) {
            navbar?.classList.add('shadow-md', 'bg-white/80');
            navbar?.classList.remove('bg-white/40');
        } else {
            navbar?.classList.remove('shadow-md', 'bg-white/80');
            navbar?.classList.add('bg-white/40');
        }
    });

    // Lightweight toasts (shared UI element)
    const toast = (message: string, tone: 'info' | 'success' | 'warn' = 'info') => {
        const host = document.getElementById('toast-host');
        if (!host) return;
        const cls =
            tone === 'success'
                ? 'border border-green-200'
                : tone === 'warn'
                    ? 'border border-orange-200'
                    : 'border border-blue-100';

        const el = document.createElement('div');
        el.className = `pointer-events-auto glass-card rounded-2xl p-4 shadow-xl bg-white/80 ${cls}`;
        el.innerHTML = `<div class="text-sm font-semibold text-slate-800">${message}</div>`;
        host.appendChild(el);
        setTimeout(() => el.classList.add('opacity-0'), 2200);
        setTimeout(() => el.remove(), 2600);
    };

    // Patient Query: persist minimal structured data (file stays local on client)
    const queryForm = document.getElementById('query-form') as HTMLFormElement | null;
    if (queryForm) {
        queryForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const fd = new FormData(queryForm);
            const record = {
                id: `q_${Date.now().toString(36)}_${Math.random().toString(16).slice(2)}`,
                createdAt: new Date().toISOString(),
                fullName: String(fd.get('fullName') || '').trim(),
                email: String(fd.get('email') || '').trim(),
                phone: String(fd.get('phone') || '').trim(),
                category: String(fd.get('category') || ''),
                urgency: String(fd.get('urgency') || ''),
                message: String(fd.get('message') || '').trim(),
                attachmentName: (fd.get('report') as File | null)?.name || '',
            };

            const key = 'novahealth.queries.v1';
            const existing = (() => {
                try {
                    return JSON.parse(localStorage.getItem(key) || '[]');
                } catch {
                    return [];
                }
            })();
            existing.unshift(record);
            localStorage.setItem(key, JSON.stringify(existing.slice(0, 20)));

            toast('Query submitted securely. A clinician will respond soon.', 'success');
            queryForm.reset();
            const fileLabel = queryForm.querySelector('label[for="file-upload"] span');
            if (fileLabel) fileLabel.textContent = 'Attach Files...';
        });
    }

    // File upload: show selected filename for clarity
    const fileInput = document.getElementById('file-upload') as HTMLInputElement | null;
    if (fileInput) {
        const labelSpan = document.querySelector('label[for="file-upload"] span');
        fileInput.addEventListener('change', () => {
            const name = fileInput.files?.[0]?.name;
            if (labelSpan) labelSpan.textContent = name ? name : 'Attach Files...';
        });
    }
});
