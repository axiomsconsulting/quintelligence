import { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
  Legend,
} from 'recharts';
import { format, parseISO, startOfDay, eachDayOfInterval, subDays } from 'date-fns';
import { TrendingUp, TrendingDown, Minus, Info } from 'lucide-react';

interface TrainingDataRow {
  id: string;
  data_type: string;
  make: string | null;
  model: string | null;
  year: number | null;
  mileage: number | null;
  condition_rating: number | null;
  actual_price: number | null;
  predicted_price: number | null;
  source: string | null;
  created_at: string;
}

interface DataQualityChartProps {
  data: TrainingDataRow[];
  timeRange: '7d' | '30d' | '90d' | 'all';
}

interface DailyQualityScore {
  date: string;
  displayDate: string;
  qualityScore: number;
  completeness: number;
  recordCount: number;
  biasScore: number;
}

function calculateQualityScore(records: TrainingDataRow[]): {
  qualityScore: number;
  completeness: number;
  biasScore: number;
} {
  if (records.length === 0) {
    return { qualityScore: 0, completeness: 0, biasScore: 0 };
  }

  // Completeness: Check for required fields
  let totalFields = 0;
  let filledFields = 0;

  records.forEach(record => {
    // Check key fields
    totalFields += 5; // make, model, year, actual_price, data_type
    if (record.make) filledFields++;
    if (record.model) filledFields++;
    if (record.year) filledFields++;
    if (record.actual_price) filledFields++;
    if (record.data_type) filledFields++;
  });

  const completeness = Math.round((filledFields / totalFields) * 100);

  // Bias Score: Check manufacturer diversity
  const makeCounts: Record<string, number> = {};
  records.forEach(record => {
    const make = record.make?.toUpperCase() || 'UNKNOWN';
    makeCounts[make] = (makeCounts[make] || 0) + 1;
  });

  const makeEntries = Object.keys(makeCounts).length;
  const maxMakeCount = Math.max(...Object.values(makeCounts));
  const dominantMakePercent = records.length > 0 ? (maxMakeCount / records.length) * 100 : 0;
  
  // Bias score: lower is better for dominant percentage, higher is better for diversity
  const diversityBonus = Math.min(makeEntries * 10, 40); // Up to 40 points for diversity
  const dominancepenalty = dominantMakePercent > 50 ? (dominantMakePercent - 50) : 0;
  const biasScore = Math.max(0, Math.min(100, 60 + diversityBonus - dominancepenalty));

  // Overall quality score: weighted average
  const qualityScore = Math.round((completeness * 0.6) + (biasScore * 0.4));

  return { qualityScore, completeness, biasScore };
}

export function DataQualityChart({ data, timeRange }: DataQualityChartProps) {
  const chartData = useMemo((): DailyQualityScore[] => {
    if (!data || data.length === 0) return [];

    const now = new Date();
    const daysBack = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : timeRange === '90d' ? 90 : 365;
    const startDate = subDays(now, daysBack);

    // Group records by day
    const recordsByDay: Record<string, TrainingDataRow[]> = {};
    
    data.forEach(record => {
      const day = format(parseISO(record.created_at), 'yyyy-MM-dd');
      if (!recordsByDay[day]) {
        recordsByDay[day] = [];
      }
      recordsByDay[day].push(record);
    });

    // Generate data for each day in range
    const days = eachDayOfInterval({ start: startDate, end: now });
    
    // Calculate cumulative quality over time
    let cumulativeRecords: TrainingDataRow[] = [];
    
    return days.map(day => {
      const dayKey = format(day, 'yyyy-MM-dd');
      const dayRecords = recordsByDay[dayKey] || [];
      
      // Add new records to cumulative
      cumulativeRecords = [...cumulativeRecords, ...dayRecords];
      
      const { qualityScore, completeness, biasScore } = calculateQualityScore(cumulativeRecords);
      
      return {
        date: dayKey,
        displayDate: format(day, 'MMM d'),
        qualityScore,
        completeness,
        biasScore,
        recordCount: dayRecords.length,
      };
    }).filter((_, idx, arr) => {
      // For longer ranges, sample fewer points
      if (timeRange === '90d' || timeRange === 'all') {
        return idx % 3 === 0 || idx === arr.length - 1;
      }
      return true;
    });
  }, [data, timeRange]);

  const trend = useMemo(() => {
    if (chartData.length < 2) return 'neutral';
    
    const recentScores = chartData.slice(-7);
    const olderScores = chartData.slice(-14, -7);
    
    if (recentScores.length === 0 || olderScores.length === 0) return 'neutral';
    
    const recentAvg = recentScores.reduce((a, b) => a + b.qualityScore, 0) / recentScores.length;
    const olderAvg = olderScores.reduce((a, b) => a + b.qualityScore, 0) / olderScores.length;
    
    const diff = recentAvg - olderAvg;
    if (diff > 3) return 'up';
    if (diff < -3) return 'down';
    return 'neutral';
  }, [chartData]);

  const currentScore = chartData.length > 0 ? chartData[chartData.length - 1].qualityScore : 0;
  const totalImports = chartData.reduce((sum, day) => sum + day.recordCount, 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              Import Quality Over Time
              <Tooltip>
                <TooltipTrigger>
                  <Info className="w-4 h-4 text-muted-foreground" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p>
                    Quality score is calculated from data completeness (60%) and 
                    manufacturer diversity/bias (40%). Higher scores indicate 
                    more reliable training data.
                  </p>
                </TooltipContent>
              </Tooltip>
            </CardTitle>
            <CardDescription>
              Tracking cumulative data quality as new imports are added
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-2xl font-bold font-mono">{currentScore}%</p>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                {trend === 'up' && <TrendingUp className="w-4 h-4 text-emerald-500" />}
                {trend === 'down' && <TrendingDown className="w-4 h-4 text-destructive" />}
                {trend === 'neutral' && <Minus className="w-4 h-4" />}
                <span>{trend === 'up' ? 'Improving' : trend === 'down' ? 'Declining' : 'Stable'}</span>
              </div>
            </div>
            <Badge variant="outline">{totalImports} imports</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {chartData.length > 0 ? (
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="qualityGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="completenessGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="displayDate" 
                  tick={{ fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  className="fill-muted-foreground"
                />
                <YAxis 
                  domain={[0, 100]}
                  tick={{ fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  className="fill-muted-foreground"
                  tickFormatter={(value) => `${value}%`}
                />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                  }}
                  formatter={(value: number, name: string) => [
                    `${value}%`,
                    name === 'qualityScore' ? 'Quality Score' : 
                    name === 'completeness' ? 'Completeness' : 'Bias Score'
                  ]}
                  labelFormatter={(label) => `Date: ${label}`}
                />
                <Legend 
                  formatter={(value) => 
                    value === 'qualityScore' ? 'Quality Score' : 
                    value === 'completeness' ? 'Completeness' : 'Bias Score'
                  }
                />
                <Area
                  type="monotone"
                  dataKey="qualityScore"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  fill="url(#qualityGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="completeness"
                  stroke="hsl(var(--chart-2))"
                  strokeWidth={2}
                  fill="url(#completenessGradient)"
                />
                <Line
                  type="monotone"
                  dataKey="biasScore"
                  stroke="hsl(var(--chart-3))"
                  strokeWidth={2}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-[300px] flex items-center justify-center text-muted-foreground">
            <p>No import data available for this time range</p>
          </div>
        )}

        {/* Legend Explanation */}
        <div className="grid grid-cols-3 gap-4 mt-6 pt-4 border-t">
          <div className="text-center">
            <div className="w-3 h-3 rounded-full bg-primary mx-auto mb-1" />
            <p className="text-xs font-medium">Quality Score</p>
            <p className="text-xs text-muted-foreground">Overall data health</p>
          </div>
          <div className="text-center">
            <div className="w-3 h-3 rounded-full mx-auto mb-1" style={{ backgroundColor: 'hsl(var(--chart-2))' }} />
            <p className="text-xs font-medium">Completeness</p>
            <p className="text-xs text-muted-foreground">Required field coverage</p>
          </div>
          <div className="text-center">
            <div className="w-3 h-3 rounded-full mx-auto mb-1" style={{ backgroundColor: 'hsl(var(--chart-3))' }} />
            <p className="text-xs font-medium">Bias Score</p>
            <p className="text-xs text-muted-foreground">Manufacturer diversity</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
