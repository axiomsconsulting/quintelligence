/**
 * Data Quality Validator
 * 
 * Validates training data for ML readiness, identifies issues,
 * and suggests imputations for missing/invalid values.
 */

export interface DataQualityIssue {
  field: string;
  type: 'missing' | 'invalid' | 'suspicious' | 'outlier';
  severity: 'critical' | 'warning' | 'info';
  message: string;
}

export interface ImputationSuggestion {
  field: string;
  currentValue: unknown;
  suggestedValue: unknown;
  confidence: number;
  reasoning: string;
}

export interface DataQualityResult {
  isMLReady: boolean;
  overallScore: number;
  issues: DataQualityIssue[];
  imputations: ImputationSuggestion[];
  summary: string;
}

export interface TrainingDataRecord {
  id: string;
  make?: string | null;
  model?: string | null;
  year?: number | null;
  mileage?: number | null;
  condition_rating?: number | null;
  actual_price?: number | null;
  predicted_price?: number | null;
  service_history_type?: string | null;
  source?: string | null;
  data_type: string;
  created_at: string;
}

// Known makes and their average stats for imputation
const MAKE_STATS: Record<string, { avgMileage: number; avgPrice: number; avgYear: number }> = {
  'MERCEDES-BENZ': { avgMileage: 650000, avgPrice: 35000, avgYear: 2016 },
  'VAN HOOL': { avgMileage: 700000, avgPrice: 42000, avgYear: 2015 },
  'SETRA': { avgMileage: 600000, avgPrice: 38000, avgYear: 2016 },
  'VOLVO': { avgMileage: 750000, avgPrice: 32000, avgYear: 2014 },
  'SCANIA': { avgMileage: 800000, avgPrice: 30000, avgYear: 2013 },
  'MAN': { avgMileage: 700000, avgPrice: 28000, avgYear: 2015 },
  'NEOPLAN': { avgMileage: 550000, avgPrice: 45000, avgYear: 2017 },
  'IRIZAR': { avgMileage: 500000, avgPrice: 48000, avgYear: 2018 },
  'DEFAULT': { avgMileage: 650000, avgPrice: 30000, avgYear: 2015 },
};

// Price per km depreciation factor
const DEPRECIATION_PER_KM = 0.015; // €0.015 per km
const DEPRECIATION_PER_YEAR = 0.065; // 6.5% per year

/**
 * Validate a single training data record
 */
export function validateRecord(record: TrainingDataRecord, datasetStats?: DatasetStats): DataQualityResult {
  const issues: DataQualityIssue[] = [];
  const imputations: ImputationSuggestion[] = [];
  
  const makeStats = MAKE_STATS[record.make?.toUpperCase() || 'DEFAULT'] || MAKE_STATS['DEFAULT'];
  const currentYear = new Date().getFullYear();
  
  // === CRITICAL CHECKS (ML cannot use) ===
  
  // 1. Missing actual price - critical for ML training
  if (!record.actual_price || record.actual_price <= 0) {
    issues.push({
      field: 'actual_price',
      type: 'missing',
      severity: 'critical',
      message: 'Missing actual sale price - required for ML training',
    });
    
    // Suggest price based on year and mileage if available
    if (record.year && record.mileage) {
      const age = currentYear - record.year;
      const basePrice = makeStats.avgPrice;
      const ageDepreciation = basePrice * (1 - (DEPRECIATION_PER_YEAR * Math.min(age, 15)));
      const mileageAdjustment = (makeStats.avgMileage - record.mileage) * DEPRECIATION_PER_KM;
      const suggestedPrice = Math.max(2000, Math.round(ageDepreciation + mileageAdjustment));
      
      imputations.push({
        field: 'actual_price',
        currentValue: record.actual_price,
        suggestedValue: suggestedPrice,
        confidence: 0.55,
        reasoning: `Estimated from ${record.year} model year and ${record.mileage?.toLocaleString()}km mileage using ${record.make || 'average'} depreciation curves`,
      });
    }
  }
  
  // 2. Invalid mileage for used buses
  if (!record.mileage || record.mileage <= 0) {
    issues.push({
      field: 'mileage',
      type: 'missing',
      severity: 'critical',
      message: 'Missing mileage data - cannot assess vehicle condition',
    });
    
    // Suggest mileage based on year
    if (record.year) {
      const age = currentYear - record.year;
      const suggestedMileage = Math.round(age * 45000); // ~45k km/year average for buses
      
      imputations.push({
        field: 'mileage',
        currentValue: record.mileage,
        suggestedValue: suggestedMileage,
        confidence: 0.5,
        reasoning: `Estimated ${suggestedMileage.toLocaleString()}km based on ${age} years of age (45,000 km/year average for buses)`,
      });
    } else {
      imputations.push({
        field: 'mileage',
        currentValue: record.mileage,
        suggestedValue: makeStats.avgMileage,
        confidence: 0.35,
        reasoning: `Using fleet average of ${makeStats.avgMileage.toLocaleString()}km for ${record.make || 'unknown make'}`,
      });
    }
  } else if (record.mileage === 9999999) {
    // Known placeholder value
    issues.push({
      field: 'mileage',
      type: 'invalid',
      severity: 'critical',
      message: 'Mileage shows placeholder value (9,999,999) - treating as unknown',
    });
    
    if (record.year) {
      const age = currentYear - record.year;
      const suggestedMileage = Math.round(age * 45000);
      imputations.push({
        field: 'mileage',
        currentValue: record.mileage,
        suggestedValue: suggestedMileage,
        confidence: 0.45,
        reasoning: `Replaced placeholder with estimate based on ${age} years age`,
      });
    }
  }
  
  // === WARNING CHECKS ===
  
  // 3. Missing year
  if (!record.year || record.year < 1990 || record.year > currentYear + 1) {
    issues.push({
      field: 'year',
      type: record.year ? 'invalid' : 'missing',
      severity: 'warning',
      message: record.year ? `Invalid year: ${record.year}` : 'Missing model year',
    });
    
    // Suggest year based on price and mileage if available
    if (record.mileage && record.actual_price) {
      const estimatedAge = Math.round(record.mileage / 45000);
      const suggestedYear = Math.max(2000, Math.min(currentYear, currentYear - estimatedAge));
      
      imputations.push({
        field: 'year',
        currentValue: record.year,
        suggestedValue: suggestedYear,
        confidence: 0.6,
        reasoning: `Estimated year ${suggestedYear} based on ${record.mileage?.toLocaleString()}km mileage`,
      });
    }
  }
  
  // 4. Missing make
  if (!record.make || record.make.trim() === '') {
    issues.push({
      field: 'make',
      type: 'missing',
      severity: 'warning',
      message: 'Missing manufacturer - reduces prediction accuracy',
    });
  }
  
  // 5. Missing condition rating
  if (!record.condition_rating || record.condition_rating < 1 || record.condition_rating > 10) {
    issues.push({
      field: 'condition_rating',
      type: record.condition_rating ? 'invalid' : 'missing',
      severity: 'warning',
      message: 'Missing or invalid condition rating (1-10)',
    });
    
    // Suggest condition based on mileage
    if (record.mileage) {
      let suggestedCondition: number;
      if (record.mileage < 200000) suggestedCondition = 8;
      else if (record.mileage < 400000) suggestedCondition = 7;
      else if (record.mileage < 600000) suggestedCondition = 6;
      else if (record.mileage < 800000) suggestedCondition = 5;
      else suggestedCondition = 4;
      
      imputations.push({
        field: 'condition_rating',
        currentValue: record.condition_rating,
        suggestedValue: suggestedCondition,
        confidence: 0.55,
        reasoning: `Estimated condition ${suggestedCondition}/10 based on ${record.mileage.toLocaleString()}km mileage`,
      });
    }
  }
  
  // === OUTLIER CHECKS ===
  
  // 6. Suspicious mileage (too high or too low)
  if (record.mileage && record.year) {
    const age = currentYear - record.year;
    const kmPerYear = record.mileage / Math.max(age, 1);
    
    if (kmPerYear > 120000) {
      issues.push({
        field: 'mileage',
        type: 'outlier',
        severity: 'info',
        message: `Very high usage: ${Math.round(kmPerYear).toLocaleString()}km/year`,
      });
    } else if (kmPerYear < 15000 && age > 3) {
      issues.push({
        field: 'mileage',
        type: 'suspicious',
        severity: 'info',
        message: `Unusually low usage: ${Math.round(kmPerYear).toLocaleString()}km/year - verify accuracy`,
      });
    }
  }
  
  // 7. Price-mileage consistency check
  if (record.actual_price && record.mileage) {
    const pricePerKm = record.actual_price / (record.mileage / 100000);
    if (pricePerKm < 1000 && record.mileage < 300000) {
      issues.push({
        field: 'actual_price',
        type: 'suspicious',
        severity: 'warning',
        message: 'Price seems too low for the mileage - may be scrap or damaged',
      });
    } else if (pricePerKm > 50000 && record.mileage > 500000) {
      issues.push({
        field: 'actual_price',
        type: 'suspicious',
        severity: 'warning',
        message: 'Price seems unusually high for the mileage - verify accuracy',
      });
    }
  }
  
  // Calculate ML readiness
  const criticalIssues = issues.filter(i => i.severity === 'critical').length;
  const warningIssues = issues.filter(i => i.severity === 'warning').length;
  
  const isMLReady = criticalIssues === 0;
  
  // Calculate overall score (0-100)
  let score = 100;
  score -= criticalIssues * 30;
  score -= warningIssues * 10;
  score -= issues.filter(i => i.severity === 'info').length * 2;
  score = Math.max(0, Math.min(100, score));
  
  // Generate summary
  let summary: string;
  if (isMLReady) {
    if (warningIssues > 0) {
      summary = `Usable for ML with ${warningIssues} minor issue${warningIssues > 1 ? 's' : ''}`;
    } else {
      summary = 'Complete data - ready for ML training';
    }
  } else {
    summary = `Not ML-ready: ${criticalIssues} critical issue${criticalIssues > 1 ? 's' : ''} (missing required data)`;
  }
  
  return {
    isMLReady,
    overallScore: score,
    issues,
    imputations,
    summary,
  };
}

/**
 * Dataset-wide statistics for better imputations
 */
export interface DatasetStats {
  avgMileageByMake: Record<string, number>;
  avgPriceByMake: Record<string, number>;
  avgYearByMake: Record<string, number>;
  medianPrice: number;
  medianMileage: number;
}

/**
 * Calculate dataset statistics for imputation
 */
export function calculateDatasetStats(records: TrainingDataRecord[]): DatasetStats {
  const validRecords = records.filter(r => r.actual_price && r.mileage);
  
  const avgMileageByMake: Record<string, number> = {};
  const avgPriceByMake: Record<string, number> = {};
  const avgYearByMake: Record<string, number> = {};
  
  const makeGroups: Record<string, TrainingDataRecord[]> = {};
  validRecords.forEach(r => {
    const make = r.make?.toUpperCase() || 'UNKNOWN';
    if (!makeGroups[make]) makeGroups[make] = [];
    makeGroups[make].push(r);
  });
  
  Object.entries(makeGroups).forEach(([make, group]) => {
    const validMileage = group.filter(r => r.mileage).map(r => r.mileage!);
    const validPrice = group.filter(r => r.actual_price).map(r => r.actual_price!);
    const validYear = group.filter(r => r.year).map(r => r.year!);
    
    avgMileageByMake[make] = validMileage.length > 0 
      ? Math.round(validMileage.reduce((a, b) => a + b, 0) / validMileage.length)
      : MAKE_STATS['DEFAULT'].avgMileage;
    avgPriceByMake[make] = validPrice.length > 0
      ? Math.round(validPrice.reduce((a, b) => a + b, 0) / validPrice.length)
      : MAKE_STATS['DEFAULT'].avgPrice;
    avgYearByMake[make] = validYear.length > 0
      ? Math.round(validYear.reduce((a, b) => a + b, 0) / validYear.length)
      : MAKE_STATS['DEFAULT'].avgYear;
  });
  
  const allPrices = validRecords.map(r => r.actual_price!).sort((a, b) => a - b);
  const allMileages = validRecords.map(r => r.mileage!).sort((a, b) => a - b);
  
  return {
    avgMileageByMake,
    avgPriceByMake,
    avgYearByMake,
    medianPrice: allPrices[Math.floor(allPrices.length / 2)] || 30000,
    medianMileage: allMileages[Math.floor(allMileages.length / 2)] || 600000,
  };
}

/**
 * Validate an entire dataset and return summary statistics
 */
export function validateDataset(records: TrainingDataRecord[]): {
  totalRecords: number;
  mlReadyCount: number;
  issueCount: number;
  byIssueType: Record<string, number>;
  averageScore: number;
  records: Array<{ record: TrainingDataRecord; validation: DataQualityResult }>;
} {
  const stats = calculateDatasetStats(records);
  const validatedRecords = records.map(record => ({
    record,
    validation: validateRecord(record, stats),
  }));
  
  const mlReadyCount = validatedRecords.filter(r => r.validation.isMLReady).length;
  const issueCount = validatedRecords.reduce((sum, r) => sum + r.validation.issues.length, 0);
  
  const byIssueType: Record<string, number> = {};
  validatedRecords.forEach(r => {
    r.validation.issues.forEach(issue => {
      const key = `${issue.field}_${issue.type}`;
      byIssueType[key] = (byIssueType[key] || 0) + 1;
    });
  });
  
  const averageScore = validatedRecords.length > 0
    ? Math.round(validatedRecords.reduce((sum, r) => sum + r.validation.overallScore, 0) / validatedRecords.length)
    : 0;
  
  return {
    totalRecords: records.length,
    mlReadyCount,
    issueCount,
    byIssueType,
    averageScore,
    records: validatedRecords,
  };
}
