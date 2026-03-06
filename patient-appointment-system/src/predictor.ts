// AI Appointment No-Show Predictor (client-side mock "AI")

type AppointmentStatus = 'requested' | 'attended' | 'no-show' | 'rescheduled';

type AppointmentRecord = {
  id: string;
  createdAt: string;
  patientName: string;
  age: number;
  gender: string;
  department: string;
  doctorId: string;
  doctorName: string;
  date: string; // yyyy-mm-dd
  timeSlot: string; // "09:00"
  notes: string;
  prediction: {
    label: 'High Probability' | 'Risk of No-Show';
    riskScore: number; // 0..100
  };
  status: AppointmentStatus;
};

const STORAGE_KEY = 'novahealth.appointments.v1';
const HISTORY_KEY = 'novahealth.attendanceHistory.v1';

function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getAppointments(): AppointmentRecord[] {
  return safeJsonParse<AppointmentRecord[]>(localStorage.getItem(STORAGE_KEY), []);
}

function setAppointments(list: AppointmentRecord[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

type AttendanceHistory = Record<string, { attended: number; noShow: number }>;

function getHistory(): AttendanceHistory {
  return safeJsonParse<AttendanceHistory>(localStorage.getItem(HISTORY_KEY), {});
}

function setHistory(h: AttendanceHistory) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(h));
}

function daysBetween(a: Date, b: Date) {
  const diff = Math.abs(b.getTime() - a.getTime());
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function calculateRiskScore(params: { patientName: string; age: number; dateISO: string; timeSlot: string }) {
  let score = 0;

  // Factor: time gap between booking and appointment
  const today = new Date();
  const appt = new Date(params.dateISO);
  if (!Number.isNaN(appt.getTime())) {
    const diffDays = daysBetween(today, appt);
    if (diffDays > 30) score += 35;
    else if (diffDays > 14) score += 18;
    else if (diffDays < 2) score -= 8;
  }

  // Factor: time slot (late afternoon slightly higher risk in many clinics)
  if (params.timeSlot) {
    const hour = parseInt(params.timeSlot.split(':')[0] || '0', 10);
    if (hour >= 15) score += 10;
    if (hour <= 10) score -= 4;
  }

  // Factor: age (mock heuristic)
  if (params.age < 25) score += 10;
  if (params.age > 65) score -= 8;

  // Factor: patient past attendance
  const history = getHistory();
  const key = params.patientName.trim().toLowerCase();
  const record = history[key];
  if (record && record.attended + record.noShow >= 2) {
    const noShowRate = record.noShow / (record.attended + record.noShow);
    score += noShowRate * 40;
  }

  return clamp(Math.round(score), 0, 100);
}

function predictionLabel(riskScore: number): AppointmentRecord['prediction']['label'] {
  return riskScore >= 45 ? 'Risk of No-Show' : 'High Probability';
}

function pill(label: string, tone: 'good' | 'warn' | 'neutral') {
  const cls =
    tone === 'good'
      ? 'bg-green-100 text-green-800'
      : tone === 'warn'
        ? 'bg-orange-100 text-orange-800'
        : 'bg-slate-100 text-slate-700';
  return `<span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${cls}">${label}</span>`;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

function renderDashboard() {
  const empty = document.getElementById('appointments-empty');
  const listEl = document.getElementById('appointments-list');
  if (!empty || !listEl) return;

  const appts = getAppointments().slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (!appts.length) {
    empty.classList.remove('hidden');
    listEl.classList.add('hidden');
    listEl.innerHTML = '';
    return;
  }

  empty.classList.add('hidden');
  listEl.classList.remove('hidden');

  listEl.innerHTML = appts
    .map((a) => {
      const predTone = a.prediction.label === 'Risk of No-Show' ? 'warn' : 'good';
      const statusTone = a.status === 'requested' ? 'neutral' : a.status === 'attended' ? 'good' : a.status === 'no-show' ? 'warn' : 'neutral';
      const title = `${escapeHtml(a.patientName)} • ${escapeHtml(a.department)} • ${escapeHtml(a.doctorName)}`;
      const when = `${escapeHtml(a.date)} • ${escapeHtml(a.timeSlot)}`;

      return `
        <div class="rounded-2xl bg-white/60 border border-white/60 p-4">
          <div class="flex items-start justify-between gap-4">
            <div>
              <div class="text-sm font-bold text-slate-900">${title}</div>
              <div class="mt-1 text-xs text-slate-500">${when}</div>
              <div class="mt-2 flex flex-wrap gap-2">
                ${pill(`Attendance Prediction: ${a.prediction.label}`, predTone)}
                ${pill(`Status: ${a.status.replace('-', ' ')}`, statusTone)}
                <span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-100">Risk Score: ${a.prediction.riskScore}</span>
              </div>
            </div>
            <div class="flex flex-col gap-2">
              <button class="px-3 py-2 rounded-xl text-[11px] font-bold bg-white/70 border border-white/60 hover:bg-white transition-colors" data-appt-action="attended" data-id="${a.id}">Mark Attended</button>
              <button class="px-3 py-2 rounded-xl text-[11px] font-bold bg-white/70 border border-white/60 hover:bg-white transition-colors" data-appt-action="no-show" data-id="${a.id}">Mark No-Show</button>
            </div>
          </div>
          ${
            a.notes
              ? `<div class="mt-3 text-xs text-slate-600"><span class="font-semibold text-slate-700">Notes:</span> ${escapeHtml(a.notes)}</div>`
              : ''
          }
        </div>
      `;
    })
    .join('');
}

function updateHistory(patientName: string, outcome: 'attended' | 'no-show') {
  const key = patientName.trim().toLowerCase();
  if (!key) return;
  const h = getHistory();
  const current = h[key] ?? { attended: 0, noShow: 0 };
  if (outcome === 'attended') current.attended += 1;
  if (outcome === 'no-show') current.noShow += 1;
  h[key] = current;
  setHistory(h);
}

function toast(message: string, tone: 'info' | 'success' | 'warn' = 'info') {
  const host = document.getElementById('toast-host');
  if (!host) return;
  const id = `t_${Math.random().toString(16).slice(2)}`;
  const cls =
    tone === 'success'
      ? 'bg-white/80 border border-green-200 text-slate-800'
      : tone === 'warn'
        ? 'bg-white/80 border border-orange-200 text-slate-800'
        : 'bg-white/80 border border-blue-100 text-slate-800';

  const el = document.createElement('div');
  el.id = id;
  el.className = `pointer-events-auto glass-card rounded-2xl p-4 shadow-xl ${cls}`;
  el.innerHTML = `<div class="text-sm font-semibold">${escapeHtml(message)}</div>`;
  host.appendChild(el);
  setTimeout(() => el.classList.add('opacity-0'), 2200);
  setTimeout(() => el.remove(), 2600);
}

export function initPredictor() {
  const form = document.getElementById('appointment-form') as HTMLFormElement | null;
  const dateInput = document.getElementById('appointment-date') as HTMLInputElement | null;
  const ageInput = document.getElementById('patient-age') as HTMLInputElement | null;
  const nameInput = document.getElementById('patient-name') as HTMLInputElement | null;
  const deptSelect = document.getElementById('department-select') as HTMLSelectElement | null;
  const doctorSelect = document.getElementById('doctor-select') as HTMLSelectElement | null;
  const timeSelect = document.getElementById('time-slot') as HTMLSelectElement | null;
  const notes = document.getElementById('symptoms-notes') as HTMLTextAreaElement | null;
  const warningLabel = document.getElementById('no-show-warning');
  const clearBtn = document.getElementById('clear-appointments') as HTMLButtonElement | null;

  if (!form || !dateInput || !ageInput || !nameInput || !deptSelect || !doctorSelect || !timeSelect || !notes || !warningLabel) return;

  const simulatePrediction = () => {
    const patientName = nameInput.value.trim();
    const dateISO = dateInput.value;
    const age = parseInt(ageInput.value || '0', 10);
    const timeSlot = timeSelect.value;

    if (!patientName || !dateISO) {
      warningLabel.classList.add('hidden');
      return;
    }

    const riskScore = calculateRiskScore({ patientName, age: Number.isFinite(age) ? age : 0, dateISO, timeSlot });
    const label = predictionLabel(riskScore);

    if (label === 'Risk of No-Show') {
      warningLabel.classList.remove('hidden');
      warningLabel.classList.add('animate-[fadeIn_0.5s_ease-out]');
    } else {
      warningLabel.classList.add('hidden');
    }
  };

  // Predict when meaningful inputs change
  dateInput.addEventListener('change', simulatePrediction);
  ageInput.addEventListener('input', simulatePrediction);
  nameInput.addEventListener('input', simulatePrediction);
  timeSelect.addEventListener('change', simulatePrediction);

  // Inline actions on no-show panel
  warningLabel.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest('button[data-action]') as HTMLButtonElement | null;
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'remind') toast('Reminder queued: SMS + email notification scheduled.', 'success');
    if (action === 'reschedule') toast('Reschedule suggested: pick a nearer date to reduce no-show risk.', 'info');
    if (action === 'waitlist') toast('Waitlist option prepared: slot can be offered if unconfirmed.', 'warn');
  });

  // Dashboard actions
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest('button[data-appt-action]') as HTMLButtonElement | null;
    if (!btn) return;
    const action = btn.dataset.apptAction as 'attended' | 'no-show' | undefined;
    const id = btn.dataset.id;
    if (!action || !id) return;

    const list = getAppointments();
    const idx = list.findIndex((a) => a.id === id);
    if (idx === -1) return;
    list[idx] = { ...list[idx], status: action };
    setAppointments(list);
    updateHistory(list[idx].patientName, action);
    toast(action === 'attended' ? 'Marked attended. Thanks — prediction model improves over time.' : 'Marked no-show. Next suggestions will be more proactive.', action === 'attended' ? 'success' : 'warn');
    renderDashboard();
  });

  clearBtn?.addEventListener('click', () => {
    setAppointments([]);
    toast('Appointment dashboard cleared.', 'info');
    renderDashboard();
  });

  // Form submission -> create record + show in dashboard
  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const patientName = nameInput.value.trim();
    const age = parseInt(ageInput.value || '0', 10);
    const gender = (document.getElementById('patient-gender') as HTMLSelectElement | null)?.value || '';
    const department = deptSelect.value;
    const doctorId = doctorSelect.value;
    const doctorName = doctorSelect.options[doctorSelect.selectedIndex]?.text?.split('—')[0]?.trim() || 'Assigned Doctor';
    const date = dateInput.value;
    const timeSlot = timeSelect.value;
    const notesText = notes.value.trim();

    if (!patientName || !department || !doctorId || !date || !timeSlot) {
      toast('Please complete all required appointment fields.', 'warn');
      return;
    }

    const riskScore = calculateRiskScore({ patientName, age: Number.isFinite(age) ? age : 0, dateISO: date, timeSlot });
    const label = predictionLabel(riskScore);

    const record: AppointmentRecord = {
      id: `a_${Date.now().toString(36)}_${Math.random().toString(16).slice(2)}`,
      createdAt: new Date().toISOString(),
      patientName,
      age: Number.isFinite(age) ? age : 0,
      gender,
      department,
      doctorId,
      doctorName,
      date,
      timeSlot,
      notes: notesText,
      prediction: { label, riskScore },
      status: 'requested',
    };

    const list = getAppointments();
    list.unshift(record);
    setAppointments(list.slice(0, 12));

    toast('Appointment request submitted. AI status added to dashboard.', 'success');
    renderDashboard();

    (form as HTMLFormElement).reset();
    warningLabel.classList.add('hidden');
    document.getElementById('ai-suggestion-panel')?.classList.add('hidden');

    // disable doctor select until department chosen again
    const docSel = document.getElementById('doctor-select') as HTMLSelectElement | null;
    if (docSel) {
      docSel.disabled = true;
      docSel.innerHTML = `<option value="">Select a department first...</option>`;
    }
  });

  // initial render
  renderDashboard();
}
