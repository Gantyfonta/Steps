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
  const avgEl = document.getElementById('avg-steps');
  const totalEl = document.getElementById('total-steps');
  const goalPercentEl = document.getElementById('goal-percent');
  const goalCircle = document.getElementById('goal-circle') as unknown as SVGCircleElement | null;
  
  if (avgEl) avgEl.textContent = average.toLocaleString();
  if (totalEl) totalEl.textContent = total.toLocaleString();

  // Today's Goal (Default 10,000)
  const todayEntry = tracker.getEntries().find(e => isSameDay(parseISO(e.date), startOfToday()));
  const todaySteps = todayEntry ? todayEntry.count : 0;
  const goal = 10000;
  const percent = Math.min(Math.round((todaySteps / goal) * 100), 100);
  
  if (goalPercentEl) goalPercentEl.textContent = `${percent}%`;
  if (goalCircle) {
    const circumference = 2 * Math.PI * 20; // r=20
    const offset = circumference - (percent / 100) * circumference;
    goalCircle.style.strokeDasharray = `${circumference}`;
    goalCircle.style.strokeDashoffset = `${offset}`;
  }
}

function renderChart() {
  const container = document.getElementById('chart-container');
  const emptyMsg = document.getElementById('chart-empty');
  if (!container || !emptyMsg) return;

  const data = tracker.getPastWeekData();
  const maxSteps = Math.max(...data.map(d => d.count), 5000); // Min scale of 5000

  // Check if all are zero
  const hasData = data.some(d => d.count > 0);
  emptyMsg.style.display = hasData ? 'none' : 'flex';

  // Clear existing bars
  const existingBars = container.querySelectorAll('.chart-bar-group');
  existingBars.forEach(b => b.remove());

  data.forEach(d => {
    const heightPercent = (d.count / maxSteps) * 100;
    
    const barGroup = document.createElement('div');
    barGroup.className = 'chart-bar-group flex flex-col items-center gap-2 flex-1 group';
    
    const barWrapper = document.createElement('div');
    barWrapper.className = 'w-full h-32 bg-neutral-50 rounded-lg flex items-end overflow-hidden relative';
    
    const bar = document.createElement('div');
    bar.className = 'w-full bg-neutral-900 chart-bar-transition group-hover:bg-neutral-700';
    bar.style.height = '0%'; // Start at 0 for animation

    const label = document.createElement('span');
    label.className = 'text-[9px] font-mono text-neutral-400 uppercase tracking-tighter';
    label.textContent = d.date;

    const tooltip = document.createElement('div');
    tooltip.className = 'absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-neutral-900 text-white text-[9px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10';
    tooltip.textContent = `${d.count.toLocaleString()} steps`;

    barWrapper.appendChild(bar);
    barWrapper.appendChild(tooltip);
    barGroup.appendChild(barWrapper);
    barGroup.appendChild(label);
    container.appendChild(barGroup);

    // Trigger animation
    setTimeout(() => {
      bar.style.height = `${heightPercent}%`;
    }, 50);
  });
}

function renderHistory() {
  const list = document.getElementById('history-list');
  if (!list) return;

  const entries = tracker.getEntries();
  
  if (entries.length === 0) {
    list.innerHTML = `<div class="text-neutral-400 font-mono text-xs uppercase tracking-widest py-8 border-t border-neutral-200 text-center">No logs found</div>`;
    return;
  }

  list.innerHTML = '';
  entries.forEach(entry => {
    const item = document.createElement('div');
    item.className = 'group flex justify-between items-center py-4 border-t border-neutral-200 hover:bg-neutral-50 px-2 -mx-2 transition-colors transition-rounded rounded-xl';
    
    const dateFormatted = format(parseISO(entry.date), 'MMMM do, yyyy');
    
    item.innerHTML = `
      <div class="flex items-center gap-4">
        <div class="w-8 h-8 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-400">
           <i data-lucide="calendar" class="w-4 h-4"></i>
        </div>
        <div>
          <p class="text-sm font-medium">${dateFormatted}</p>
          <p class="text-xs text-neutral-400 font-mono">${entry.count.toLocaleString()} STEPS</p>
        </div>
      </div>
      <button class="delete-btn opacity-0 group-hover:opacity-100 transition-opacity p-2 text-neutral-300 hover:text-red-500" data-id="${entry.id}">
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
