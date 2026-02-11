import React, { useState, useEffect } from 'react';
import { TimeConfig } from '../types';
import { CalendarRange, TrendingDown, TrendingUp, Calendar, Lock, Unlock, Percent, ChevronDown, ChevronUp } from 'lucide-react';

interface TargetPacingCardProps {
  target: number;
  achieved: number;
  config: TimeConfig;
  isSupervisor: boolean;
  salesPersonName?: string | null;
}

const TargetPacingCard: React.FC<TargetPacingCardProps> = ({ target, achieved, config, isSupervisor, salesPersonName }) => {
  const { year, month, totalWorkingDays, daysElapsed } = config;
  
  // State for manual entries of past weeks (key: weekNum, value: amount)
  const [weeklyActuals, setWeeklyActuals] = useState<Record<number, number>>({});
  const [expandedWeek, setExpandedWeek] = useState<number | null>(null);

  // Load saved manual data from local storage
  useEffect(() => {
    const saved = localStorage.getItem(`weekly_actuals_${year}_${month}`);
    if (saved) {
      try {
        setWeeklyActuals(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse saved weekly data");
      }
    }
  }, [year, month]);

  const handleManualInput = (weekNum: number, value: string) => {
    const num = parseFloat(value.replace(/[^0-9]/g, ''));
    const newData = { ...weeklyActuals, [weekNum]: isNaN(num) ? 0 : num };
    setWeeklyActuals(newData);
    localStorage.setItem(`weekly_actuals_${year}_${month}`, JSON.stringify(newData));
  };
  
  // Daily Run Rate based on total days in month
  const dailyTarget = target / totalWorkingDays;
  const expectedToDate = dailyTarget * daysElapsed;
  const pacingDiff = achieved - expectedToDate;

  // Helper to retrieve daily breakdown from global history
  const getDailyData = (day: number) => {
      const historyKey = `sales_accumulation_${year}_${month}`;
      const historyData = JSON.parse(localStorage.getItem(historyKey) || '{}');
      const dateKey = new Date(year, month, day).toISOString().split('T')[0];
      const dayData = historyData[dateKey] || {};

      if (salesPersonName) {
          // Individual View
          return typeof dayData[salesPersonName] === 'number' ? dayData[salesPersonName] : 0;
      } else {
          // Total Department View - Sum all people for that day
          let sum = 0;
          Object.values(dayData).forEach((val) => {
              if (typeof val === 'number') sum += val;
          });
          return sum;
      }
  };

  const toggleWeek = (weekNum: number) => {
      if (expandedWeek === weekNum) setExpandedWeek(null);
      else setExpandedWeek(weekNum);
  };

  // --- Dynamic Calendar Week Generation ---
  const weeks: { weekNum: number; startDay: number; endDay: number; daysCount: number }[] = [];
  let currentStart = 1;
  let currentWeekNum = 1;
  
  for (let d = 1; d <= totalWorkingDays; d++) {
      const date = new Date(year, month, d);
      const dayOfWeek = date.getDay(); // 0 = Sunday
      
      if (dayOfWeek === 0 || d === totalWorkingDays) {
          weeks.push({
              weekNum: currentWeekNum,
              startDay: currentStart,
              endDay: d,
              daysCount: (d - currentStart) + 1
          });
          currentStart = d + 1;
          currentWeekNum++;
      }
  }

  const activeWeekIndex = weeks.findIndex(w => daysElapsed >= w.startDay && daysElapsed <= w.endDay);
  const currentWeekIdx = activeWeekIndex === -1 ? (daysElapsed > totalWorkingDays ? weeks.length - 1 : 0) : activeWeekIndex;

  // Calculate "Implied Current Week Actual"
  let sumPastManual = 0;
  weeks.forEach((w, idx) => {
    if (idx < currentWeekIdx) {
      sumPastManual += weeklyActuals[w.weekNum] || 0;
    }
  });
  
  const currentWeekImpliedActual = Math.max(0, achieved - sumPastManual);

  return (
    <div className="bg-white rounded-xl p-4 border border-slate-200 mb-6 shadow-sm">
        <div className="flex items-center justify-between mb-4 border-b border-slate-50 pb-2">
            <div className="flex items-center gap-2">
                <div className="p-1 bg-indigo-50 rounded">
                    <CalendarRange className="w-3.5 h-3.5 text-indigo-600" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">Breakdown Mingguan</h4>
            </div>
            <div className="flex items-center gap-2">
               {isSupervisor ? <Unlock className="w-3 h-3 text-emerald-500" /> : <Lock className="w-3 h-3 text-slate-300" />}
               <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded-full text-slate-500 font-medium">
                  {weeks.length} Weeks
               </span>
            </div>
        </div>

        {/* Pacing Status */}
        <div className="flex justify-between items-center mb-6 bg-slate-50 p-3 rounded-lg border border-slate-100">
            <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Status Hari ke-{daysElapsed}</span>
                <span className="text-xs text-slate-600">Pacing Gap</span>
            </div>
            <div className={`text-sm font-bold flex items-center gap-1.5 ${pacingDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {pacingDiff >= 0 ? <TrendingUp className="w-4 h-4"/> : <TrendingDown className="w-4 h-4"/>}
                {pacingDiff >= 0 ? '+' : ''}Rp {Math.abs(pacingDiff).toLocaleString('id-ID', { maximumFractionDigits: 0 })}
            </div>
        </div>

        <div className="space-y-0 relative pl-2">
            {/* Connector Line (visual) */}
            <div className="absolute left-[19px] top-4 bottom-8 w-px bg-slate-200 z-0"></div>

            {weeks.map((week, idx) => {
                const weekTarget = dailyTarget * week.daysCount;
                const isPast = idx < currentWeekIdx;
                const isCurrent = idx === currentWeekIdx;
                const isFuture = idx > currentWeekIdx;
                const isExpanded = expandedWeek === week.weekNum;
                
                // Determine Actual Value
                let actualValue = 0;
                if (isPast) {
                    actualValue = weeklyActuals[week.weekNum] || 0;
                } else if (isCurrent) {
                    actualValue = currentWeekImpliedActual;
                } else {
                    actualValue = 0;
                }

                const percent = weekTarget > 0 ? Math.round((actualValue / weekTarget) * 100) : 0;
                let percentColor = 'bg-slate-100 text-slate-400';
                if (!isFuture) {
                    if (percent >= 100) percentColor = 'bg-emerald-100 text-emerald-700';
                    else if (percent >= 80) percentColor = 'bg-amber-100 text-amber-700';
                    else percentColor = 'bg-rose-100 text-rose-700';
                }

                return (
                    <div key={week.weekNum} className={`relative z-10 flex flex-col pl-8 py-3 group ${!isFuture ? 'opacity-100' : 'opacity-60'}`}>
                        {/* Dot Indicator */}
                        <div className={`absolute left-2.5 top-4 w-5 h-5 -ml-2.5 rounded-full border-2 z-20 flex items-center justify-center bg-white transition-all duration-300 ${isCurrent ? 'border-indigo-500 scale-110 shadow-md shadow-indigo-100' : isPast ? 'border-emerald-400' : 'border-slate-200'}`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${isCurrent ? 'bg-indigo-500 animate-pulse' : isPast ? 'bg-emerald-400' : 'bg-slate-200'}`}></div>
                        </div>

                        <div className={`p-3 rounded-lg border transition-all duration-300 ${isCurrent ? 'bg-white border-indigo-200 shadow-md shadow-indigo-50' : 'bg-transparent border-transparent hover:bg-slate-50'}`}>
                            {/* Header Row */}
                            <div className="flex justify-between items-center mb-2 cursor-pointer" onClick={() => toggleWeek(week.weekNum)}>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className={`block text-xs font-bold ${isCurrent ? 'text-indigo-700' : 'text-slate-700'}`}>
                                            Minggu {week.weekNum}
                                        </span>
                                        <span className="text-[10px] text-slate-400 font-normal">
                                            ({week.startDay} - {week.endDay} {new Date(year, month).toLocaleString('id-ID', { month: 'short' })})
                                        </span>
                                    </div>
                                    <span className="text-[10px] text-slate-400 font-medium">
                                        Target: Rp {(weekTarget/1000000).toFixed(1)}jt
                                    </span>
                                </div>
                                
                                <div className="flex items-center gap-2">
                                    {!isFuture && (
                                        <div className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${percentColor}`}>
                                            <Percent className="w-2.5 h-2.5" />
                                            {percent}%
                                        </div>
                                    )}
                                    {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                                </div>
                            </div>
                            
                            {/* Input/Display Row */}
                            <div className="flex items-center justify-between mt-1">
                                {isPast && isSupervisor ? (
                                    <input 
                                        type="text" 
                                        className="w-full text-right text-xs border border-slate-300 rounded px-2 py-1.5 focus:ring-1 focus:ring-indigo-500 outline-none bg-white"
                                        placeholder="Input Actual"
                                        value={weeklyActuals[week.weekNum] || ''}
                                        onChange={(e) => handleManualInput(week.weekNum, e.target.value)}
                                    />
                                ) : (
                                    <>
                                        <span className="text-[10px] text-slate-400">Total</span>
                                        <span className={`text-xs font-bold ${!isFuture ? 'text-slate-800' : 'text-slate-300'}`}>
                                            Rp {actualValue.toLocaleString('id-ID', { maximumFractionDigits: 0 })}
                                        </span>
                                    </>
                                )}
                            </div>

                            {/* DAILY BREAKDOWN (Expanded) */}
                            {isExpanded && (
                                <div className="mt-3 pt-3 border-t border-dashed border-slate-200 space-y-2 animate-in slide-in-from-top-2 duration-200">
                                    {Array.from({ length: week.daysCount }, (_, i) => week.startDay + i).map((day) => {
                                        const dayVal = getDailyData(day);
                                        const dateObj = new Date(year, month, day);
                                        const isToday = day === daysElapsed;
                                        
                                        // Only show if day has passed or is today (unless it has future data somehow)
                                        if (day > daysElapsed && dayVal === 0) return null;

                                        return (
                                            <div key={day} className="flex justify-between items-center text-xs">
                                                <div className="flex items-center gap-2">
                                                    <span className={`w-1.5 h-1.5 rounded-full ${isToday ? 'bg-indigo-500' : 'bg-slate-300'}`}></span>
                                                    <span className={`${isToday ? 'font-bold text-slate-700' : 'text-slate-500'}`}>
                                                        {dateObj.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}
                                                    </span>
                                                </div>
                                                <span className={`${dayVal > 0 ? 'text-slate-700 font-medium' : 'text-slate-400'}`}>
                                                    Rp {dayVal.toLocaleString('id-ID')}
                                                </span>
                                            </div>
                                        );
                                    })}
                                    <div className="p-2 bg-slate-50 rounded text-[10px] text-slate-400 italic text-center">
                                        Data diambil dari history harian
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    </div>
  );
};

export default TargetPacingCard;
