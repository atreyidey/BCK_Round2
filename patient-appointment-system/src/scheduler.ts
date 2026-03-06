// AI Appointment Load Balancer (client-side mock "AI")

type DepartmentId = 'cardiology' | 'neurology' | 'orthopedics' | 'general';
type LoadLabel = 'Low' | 'Moderate' | 'High';

type Doctor = {
  id: string;
  name: string;
  department: DepartmentId;
  specializationLabel: string;
  rating: number; // 1..5
  capacity: number; // concurrent queue capacity (mock)
  currentLoad: number; // current patients in queue (mock)
  baseWaitMinutes: number; // baseline wait (mock)
  availability: Partial<Record<number, string[]>>; // weekday (0..6) -> available time slot strings ("09:00")
};

const doctors: Doctor[] = [
  {
    id: 'c1',
    name: 'Dr. Sharma',
    department: 'cardiology',
    specializationLabel: 'Interventional Cardiology',
    rating: 4.9,
    capacity: 18,
    currentLoad: 4,
    baseWaitMinutes: 8,
    availability: { 1: ['09:00', '10:30', '13:00'], 3: ['09:00', '10:30', '15:30'], 5: ['10:30', '13:00'] },
  },
  {
    id: 'c2',
    name: 'Dr. Patel',
    department: 'cardiology',
    specializationLabel: 'Cardiac Electrophysiology',
    rating: 4.8,
    capacity: 14,
    currentLoad: 11,
    baseWaitMinutes: 14,
    availability: { 2: ['09:00', '13:00', '15:30'], 4: ['09:00', '10:30', '13:00'] },
  },
  {
    id: 'n1',
    name: 'Dr. Kim',
    department: 'neurology',
    specializationLabel: 'Headache & Epilepsy',
    rating: 4.9,
    capacity: 16,
    currentLoad: 7,
    baseWaitMinutes: 10,
    availability: { 1: ['10:30', '13:00', '15:30'], 2: ['09:00', '10:30'], 4: ['13:00', '15:30'] },
  },
  {
    id: 'o1',
    name: 'Dr. Davis',
    department: 'orthopedics',
    specializationLabel: 'Sports Injury & Rehab',
    rating: 4.7,
    capacity: 20,
    currentLoad: 3,
    baseWaitMinutes: 6,
    availability: { 1: ['09:00', '10:30', '13:00'], 3: ['10:30', '13:00', '15:30'], 5: ['09:00', '10:30'] },
  },
  {
    id: 'o2',
    name: 'Dr. Lee',
    department: 'orthopedics',
    specializationLabel: 'Joint Replacement',
    rating: 4.9,
    capacity: 12,
    currentLoad: 10,
    baseWaitMinutes: 18,
    availability: { 2: ['09:00', '10:30'], 4: ['09:00', '13:00', '15:30'] },
  },
  {
    id: 'g1',
    name: 'Dr. Rodriguez',
    department: 'general',
    specializationLabel: 'Family Medicine',
    rating: 4.8,
    capacity: 22,
    currentLoad: 5,
    baseWaitMinutes: 9,
    availability: { 1: ['09:00', '10:30', '13:00', '15:30'], 2: ['09:00', '10:30'], 3: ['13:00', '15:30'], 4: ['09:00', '10:30', '13:00'], 5: ['09:00'] },
  },
  {
    id: 'g2',
    name: 'Dr. Smith',
    department: 'general',
    specializationLabel: 'Internal Medicine',
    rating: 4.6,
    capacity: 18,
    currentLoad: 9,
    baseWaitMinutes: 12,
    availability: { 1: ['13:00', '15:30'], 3: ['09:00', '10:30'], 5: ['10:30', '13:00', '15:30'] },
  },
];

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function getLoadRatio(d: Doctor) {
  if (d.capacity <= 0) return 1;
  return clamp(d.currentLoad / d.capacity, 0, 1);
}

function getLoadLabel(d: Doctor): LoadLabel {
  const r = getLoadRatio(d);
  if (r < 0.45) return 'Low';
  if (r < 0.8) return 'Moderate';
  return 'High';
}

function estimateWaitMinutes(d: Doctor) {
  // simple queue model: base + per-patient penalty
  return Math.round(d.baseWaitMinutes + d.currentLoad * 4.5);
}

function isAvailable(d: Doctor, dateISO: string | null, timeSlot: string | null) {
  if (!dateISO || !timeSlot) return true; // if not provided yet, treat as not blocking
  const date = new Date(dateISO);
  if (Number.isNaN(date.getTime())) return true;
  const weekday = date.getDay();
  const slots = d.availability[weekday] ?? [];
  return slots.includes(timeSlot);
}

function computeScore(d: Doctor, dateISO: string | null, timeSlot: string | null) {
  const wait = estimateWaitMinutes(d);
  const loadRatio = getLoadRatio(d);
  const availabilityPenalty = isAvailable(d, dateISO, timeSlot) ? 0 : 35;
  const ratingBonus = (5 - d.rating) * 6; // lower is better

  // Weighted objective: wait time + load + availability + rating signal
  return wait * 0.75 + loadRatio * 35 + availabilityPenalty + ratingBonus;
}

function getDepartmentDoctors(dept: DepartmentId) {
  return doctors.filter((d) => d.department === dept);
}

function recommendDoctor(dept: DepartmentId, dateISO: string | null, timeSlot: string | null) {
  const options = getDepartmentDoctors(dept);
  if (!options.length) return null;
  const ranked = options
    .map((d) => ({ doctor: d, score: computeScore(d, dateISO, timeSlot) }))
    .sort((a, b) => a.score - b.score);
  return ranked[0]?.doctor ?? null;
}

function pillClass(load: LoadLabel) {
  if (load === 'Low') return 'bg-green-100 text-green-800';
  if (load === 'Moderate') return 'bg-yellow-100 text-yellow-800';
  return 'bg-red-100 text-red-800';
}

function renderDoctorAvailabilityGrid() {
  const grid = document.getElementById('doctor-availability-grid');
  if (!grid) return;

  const deptLabel: Record<DepartmentId, string> = {
    cardiology: 'Cardiology',
    neurology: 'Neurology',
    orthopedics: 'Orthopedics',
    general: 'General Practice',
  };

  grid.innerHTML = doctors
    .slice()
    .sort((a, b) => a.department.localeCompare(b.department) || a.name.localeCompare(b.name))
    .map((d) => {
      const load = getLoadLabel(d);
      const wait = estimateWaitMinutes(d);
      return `
        <div class="glass-card rounded-3xl p-6 border border-white/60 relative overflow-hidden">
          <div class="absolute -right-10 -top-10 w-28 h-28 bg-blue-100 rounded-full blur-2xl opacity-40"></div>
          <div class="flex items-start justify-between gap-4">
            <div>
              <div class="text-xs font-bold uppercase tracking-wider text-slate-500">${deptLabel[d.department]}</div>
              <div class="mt-1 text-lg font-bold text-slate-900">${d.name}</div>
              <div class="mt-1 text-xs text-slate-500">${d.specializationLabel}</div>
            </div>
            <div class="text-right">
              <div class="text-xs text-slate-500">Rating</div>
              <div class="text-sm font-bold text-slate-800">${d.rating.toFixed(1)}</div>
            </div>
          </div>
          <div class="mt-5 flex items-center justify-between gap-3">
            <div class="text-xs text-slate-600"><span class="font-semibold text-slate-800">${wait} min</span> estimated wait</div>
            <span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${pillClass(load)}">${load} load</span>
          </div>
        </div>
      `;
    })
    .join('');
}

function setSelectOptions(select: HTMLSelectElement, items: { value: string; label: string; disabled?: boolean }[]) {
  select.innerHTML = items
    .map((it) => `<option value="${it.value}" ${it.disabled ? 'disabled' : ''}>${it.label}</option>`)
    .join('');
}

export function initScheduler() {
  const departmentSelect = document.getElementById('department-select') as HTMLSelectElement | null;
  const doctorSelect = document.getElementById('doctor-select') as HTMLSelectElement | null;
  const dateInput = document.getElementById('appointment-date') as HTMLInputElement | null;
  const timeSelect = document.getElementById('time-slot') as HTMLSelectElement | null;
  const aiPanel = document.getElementById('ai-suggestion-panel');
  const aiStatsList = document.getElementById('ai-stats-list');

  renderDoctorAvailabilityGrid();

  if (!departmentSelect || !doctorSelect || !aiPanel || !aiStatsList) return;

  const updateRecommendation = () => {
    const dept = departmentSelect.value as DepartmentId | '';
    const dateISO = dateInput?.value || null;
    const timeSlot = timeSelect?.value || null;

    if (!dept) {
      doctorSelect.disabled = true;
      setSelectOptions(doctorSelect, [{ value: '', label: 'Select a department first...', disabled: true }]);
      aiPanel.classList.add('hidden');
      return;
    }

    const deptDoctors = getDepartmentDoctors(dept);
    const recommended = recommendDoctor(dept, dateISO, timeSlot);

    setSelectOptions(
      doctorSelect,
      [
        { value: '', label: 'Select a doctor...' },
        ...deptDoctors.map((d) => ({ value: d.id, label: `${d.name} — ${d.specializationLabel}` })),
      ],
    );
    doctorSelect.disabled = false;

    if (recommended) {
      doctorSelect.value = recommended.id;

      const load = getLoadLabel(recommended);
      const wait = estimateWaitMinutes(recommended);
      const available = isAvailable(recommended, dateISO, timeSlot);

      aiStatsList.innerHTML = `
        <li><span class="font-medium text-slate-800">Recommended Doctor:</span> ${recommended.name}</li>
        <li><span class="font-medium text-slate-800">Specialization Match:</span> ${recommended.specializationLabel}</li>
        <li><span class="font-medium text-slate-800">Estimated Waiting Time:</span> ${wait} minutes</li>
        <li><span class="font-medium text-slate-800">Current Patient Load:</span>
          <span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium ${pillClass(load)}">${load}</span>
        </li>
        <li><span class="font-medium text-slate-800">Availability:</span> ${available ? '<span class="text-green-700 font-semibold">Available</span>' : '<span class="text-orange-700 font-semibold">Limited</span>'}</li>
      `;

      aiPanel.classList.remove('hidden');
      aiPanel.classList.add('animate-[fadeIn_0.5s_ease-out]');
    } else {
      aiPanel.classList.add('hidden');
    }
  };

  departmentSelect.addEventListener('change', updateRecommendation);
  dateInput?.addEventListener('change', updateRecommendation);
  timeSelect?.addEventListener('change', updateRecommendation);

  // initial paint (useful if browser restores form values)
  updateRecommendation();
}
