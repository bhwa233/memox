'use client';
import { Calendar } from '@/components/ui/calendar';
import { Card } from './ui/card';
import { zhCN } from 'date-fns/locale';
import { Day, type CustomComponents } from 'react-day-picker';
import { format } from 'date-fns';
import useFilterStore from '@/store/filter';
import useCountStore from '../store/count';

const ActivityCalendar: React.FC = () => {
  const { memosCount } = useCountStore();
  const { dailyStats } = memosCount;
  const { timeFilter, setTimeFilter } = useFilterStore();
  const remarkedColor = (count: number): string => {
    if (count === 0) {
      return '';
    }
    const colorMap: Record<number, string> = {
      1: 'bg-green-600 ',
      2: 'bg-green-700 ',
      3: 'bg-green-800 ',
      4: 'bg-green-900 ',
      5: 'bg-green-950 ',
    };
    return `${colorMap[count] ?? 'bg-green-950'} text-white `;
  };

  const ActivityDay: CustomComponents['Day'] = props => {
    const date = format(props.day.date, 'yyyy/MM/dd');
    const count = dailyStats?.find(item => item.date === date)?.count ?? 0;
    return (
      <Day
        {...props}
        className={`${props.className} ${remarkedColor(count)}`}
        title={`${count}笔记于${date}`}
      />
    );
  };

  return (
    <Card className=" w-full ">
      <Calendar
        disabled={(date)=>{
          return date > new Date();
        }}
        locale={zhCN}
        captionLayout="dropdown"
        className="px-1 py-2 "
        mode="single"
        selected={timeFilter}
        onSelect={date => setTimeFilter(date)}
        classNames={{
          today: '',
        }}
        components={{
          Day: ActivityDay,
        }}
      />
    </Card>
  );
};

export default ActivityCalendar;
