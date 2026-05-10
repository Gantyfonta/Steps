import { createIcons, ArrowRight, Trash2, Calendar, Activity } from 'lucide';
import { format, subDays, startOfToday, isSameDay, parseISO, compareDesc } from 'date-fns';

// --- Types ---
interface StepEntry {
  id: string;
  count: number;
  date: string; // ISO string
}

// --- State Management ---
class StepTracker {
  private entries: StepEntry[] = [];
  private readonly STORAGE_KEY = 'step-stride-data';

  constructor() {
    this.loadData();
  }

  private loadData(): void {
    const saved = localStorage.getItem(this.STORAGE_KEY);
    if (saved) {
      try {
        this.entries = JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse step data', e);
        this.entries = [];
      }
    }
  }

  private saveData(): void {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.entries));
  }

  public addEntry(count: number, date: string): void {
    // Check if entry for this date already exists and update it, or add new
    const existingIndex = this.entries.findIndex(e => isSameDay(parseISO(e.date), parseISO(date)));
    
    if (existingIndex !== -1) {
      this.entries[existingIndex].count = count;
    } else {
      this.entries.push({
        id: crypto.randomUUID(),
        count,
        date
      });
    }

    this.saveData();
  }

  public getEntries(): StepEntry[] {
    return [...this.entries].sort((a, b) => compareDesc(parseISO(a.date), parseISO(b.date)));
  }

  public getStreak(): number {
    if (this.entries.length === 0) return 0;
    
    const sortedDates = this.entries
      .map(e => parseISO(e.date))
      .sort((a, b) => compareDesc(a, b));
      
    let streak = 0;
    let checkDate = startOfToday();
    
    // Check if today or yesterday exists to start streak
    const hasToday = sortedDates.some(d => isSameDay(d, checkDate));
    const hasYesterday = sortedDates.some(d => isSameDay(d, subDays(checkDate, 1)));
    
    if (!hasToday && !hasYesterday) return 0;
    
    if (!hasToday) checkDate = subDays(checkDate, 1);

    for (let i = 0; i < 1000; i++) { // Safety break
      const current = subDays(checkDate, streak);
      const found = sortedDates.some(d => isSameDay(d, current));
      
      if (found) {
        streak++;
      } else {
        break;
      }
    }
    
    return streak;
  }

  public getStats() {
    if (this.entries.length === 0) return { total: 0, average: 0 };
    
    const total = this.entries.reduce((sum, e) => sum + e.count, 0);
    const average = Math.round(total / this.entries.length);
    
    return { total, average };
  }

  public getPastWeekData(): { date: string, count: number }[] {
    const today = startOfToday();
    const last7Days = Array.from({ length: 7 }, (_, i) => subDays(today, i)).reverse();
    
    return last7Days.map(day => {
      const entry = this.entries.find(e => isSameDay(parseISO(e.date), day));
      return {
        date: format(day, 'EEE'),
        count: entry ? entry.count : 0
      };
    });
  }

  public clearAll(): void {
    this.entries = [];
    this.saveData();
  }

  public deleteEntry(id: string): void {
    this.entries = this.entries.filter(e => e.id !== id);
    this.saveData();
  }
}

// --- UI Logic ---
const tracker = new StepTracker();

function initIcons() {
  createIcons({
    icons: {
      ArrowRight,
      Trash2,
      Calendar,
      Activity
    }
  });
}

function updateStats() {
  const { total, average } = tracker.getStats();
  const streak = tracker.getStreak();
  
  const avgEl = document.getElementById('avg-steps');
  const totalEl = document.getElementById('total-steps');
  const goalPercentEl = document.getElementById('goal-percent');
  const goalCircle = document.getElementById('goal-circle') as unknown as SVGCircleElement | null;
  const streakEl = document.getElementById('streak-count');
  const topProgress = document.getElementById('top-progress');
  
  if (avgEl) avgEl.textContent = average.toLocaleString();
  if (totalEl) totalEl.textContent = total.toLocaleString();
  if (streakEl) streakEl.textContent = streak.toString();

  // Today's Goal (Default 10,000)
  const todayEntry = tracker.getEntries().find(e => isSameDay(parseISO(e.date), startOfToday()));
  const todaySteps = todayEntry ? todayEntry.count : 0;
  const goal = 10000;
  const percentRaw = (todaySteps / goal) * 100;
  const percent = Math.min(Math.round(percentRaw), 100 * 100); // Allow over 100 visually if we want, but capped for now
  const displayPercent = Math.min(Math.round(percentRaw), 100);

  if (goalPercentEl) goalPercentEl.textContent = `${displayPercent}%`;
  
  if (goalCircle) {
    const circumference = 2 * Math.PI * 50; // r=50
    const offset = circumference - (displayPercent / 100) * circumference;
    goalCircle.style.strokeDasharray = `${circumference}`;
    goalCircle.style.strokeDashoffset = `${offset}`;
  }

  if (topProgress) {
    topProgress.style.width = `${displayPercent}%`;
    if (displayPercent >= 100) {
      topProgress.classList.add('glow-finish');
    } else {
      topProgress.classList.remove('glow-finish');
    }
  }
}

function renderChart() {
  const container = document.getElementById('chart-container');
  const emptyMsg = document.getElementById('chart-empty');
  if (!container || !emptyMsg) return;

  const data = tracker.getPastWeekData();
  const maxSteps = Math.max(...data.map(d => d.count), 5000); 

  const hasData = data.some(d => d.count > 0);
  emptyMsg.style.opacity = hasData ? '0' : '1';
  emptyMsg.style.pointerEvents = hasData ? 'none' : 'auto';

  // Clear existing bars
  const existingBars = container.querySelectorAll('.chart-bar-group');
  existingBars.forEach(b => b.remove());

  data.forEach((d, index) => {
    const heightPercent = (d.count / maxSteps) * 100;
    
    const barGroup = document.createElement('div');
    barGroup.className = 'chart-bar-group flex flex-col items-center gap-6 flex-1 group';
    
    const barWrapper = document.createElement('div');
    barWrapper.className = 'w-full h-56 bg-neutral-50/50 rounded-[1.25rem] flex items-end overflow-hidden relative shadow-inner border border-neutral-50';
    
    const bar = document.createElement('div');
    bar.className = 'w-full bg-neutral-900 chart-bar-transition group-hover:bg-accent';
    bar.style.height = '0%'; 

    const label = document.createElement('span');
    label.className = 'text-[8px] font-mono text-neutral-300 uppercase tracking-[0.2em]';
    label.textContent = d.date;

    const tooltip = document.createElement('div');
    tooltip.className = 'absolute bottom-full mb-3 left-1/2 -translate-x-1/2 bg-neutral-900 text-white text-[8px] font-mono uppercase tracking-widest px-3 py-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0 whitespace-nowrap pointer-events-none z-20 shadow-2xl';
    tooltip.textContent = `${d.count.toLocaleString()} STEPS`;

    barWrapper.appendChild(bar);
    barWrapper.appendChild(tooltip);
    barGroup.appendChild(barWrapper);
    barGroup.appendChild(label);
    container.appendChild(barGroup);

    // Staggered animation
    setTimeout(() => {
      bar.style.height = `${heightPercent}%`;
    }, 200 + (index * 70));
  });
}

function renderHistory() {
  const list = document.getElementById('history-list');
  if (!list) return;

  const entries = tracker.getEntries();
  
  if (entries.length === 0) {
    list.innerHTML = `<div class="p-16 text-neutral-300 font-mono text-[9px] uppercase tracking-[0.3em] text-center bg-white/50 border border-dashed border-neutral-100 rounded-[2rem]">Archives are currently void</div>`;
    return;
  }

  list.innerHTML = '';
  entries.forEach((entry, index) => {
    const item = document.createElement('div');
    item.className = 'group flex justify-between items-center py-6 px-8 bg-white border border-neutral-100 hover:border-accent/20 hover:shadow-[0_20px_50px_rgba(99,102,241,0.05)] transition-all rounded-[2rem] opacity-0 translate-y-4';
    
    // Animation
    setTimeout(() => {
      item.classList.remove('opacity-0', 'translate-y-4');
      item.classList.add('opacity-100', 'translate-y-0');
    }, index * 60);

    const dateFormatted = format(parseISO(entry.date), 'MMMM do, yyyy');
    
    item.innerHTML = `
      <div class="flex items-center gap-8">
        <div class="w-12 h-12 rounded-2xl bg-neutral-50 flex items-center justify-center text-neutral-400 group-hover:bg-accent group-hover:text-white transition-all duration-700 cubic-bezier(0.16, 1, 0.3, 1)">
           <i data-lucide="calendar" class="w-5 h-5"></i>
        </div>
        <div>
          <p class="text-[12px] font-bold uppercase tracking-widest text-neutral-900">${dateFormatted}</p>
          <div class="flex items-center gap-3 mt-1.5">
            <p class="text-[10px] text-accent font-mono uppercase tracking-widest font-bold">${entry.count.toLocaleString()} STEPS</p>
            <span class="w-1 h-1 bg-neutral-100 rounded-full"></span>
            <p class="text-[9px] text-neutral-300 font-mono uppercase tracking-widest">Logged at sync</p>
          </div>
        </div>
      </div>
      <button class="delete-btn opacity-0 group-hover:opacity-100 transition-all p-3 text-neutral-200 hover:text-red-500 hover:bg-red-50 rounded-2xl" data-id="${entry.id}">
        <i data-lucide="trash-2" class="w-4 h-4"></i>
      </button>
    `;
    
    list.appendChild(item);
  });

  // Re-init icons for the new elements
  initIcons();

  // Add delete listeners
  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = (e.currentTarget as HTMLElement).dataset.id;
      if (id) {
        tracker.deleteEntry(id);
        refreshUI();
      }
    });
  });
}

function refreshUI() {
  updateStats();
  renderChart();
  renderHistory();
}

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('step-form') as HTMLFormElement;
  const dateInput = document.getElementById('step-date') as HTMLInputElement;
  const countInput = document.getElementById('step-count') as HTMLInputElement;
  const currentDateEl = document.getElementById('current-date');
  const clearBtn = document.getElementById('clear-data');

  // Set default date to today
  const today = format(startOfToday(), 'yyyy-MM-dd');
  dateInput.value = today;
  if (currentDateEl) currentDateEl.textContent = format(startOfToday(), 'EEEE, MMM do');

  // Form submission
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const count = parseInt(countInput.value, 10);
    const date = dateInput.value;
    
    if (!isNaN(count) && date) {
      tracker.addEntry(count, date);
      countInput.value = '';
      refreshUI();
    }
  });

  // Clear all data
  clearBtn?.addEventListener('click', () => {
    if (confirm('Are you sure you want to delete all movement history? This cannot be undone.')) {
      tracker.clearAll();
      refreshUI();
    }
  });

  initIcons();
  refreshUI();
});
