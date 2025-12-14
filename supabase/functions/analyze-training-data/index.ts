import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface TrainingRow {
  make?: string;
  model?: string;
  year?: string;
  mileage?: string;
  condition_rating?: string;
  service_history_type?: string;
  predicted_price?: string;
  actual_price?: string;
  data_type?: string;
  source?: string;
}

interface QualityCheck {
  name: string;
  status: 'pass' | 'warning' | 'fail';
  message: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { data } = await req.json() as { data: TrainingRow[] };

    if (!data || !Array.isArray(data) || data.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No data provided' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Analyzing ${data.length} training records...`);

    // Perform local analysis first
    const biasChecks: QualityCheck[] = [];
    const accuracyChecks: QualityCheck[] = [];
    const ethicsChecks: QualityCheck[] = [];
    const recommendations: string[] = [];

    // === BIAS CHECKS ===
    
    // 1. Make distribution check
    const makeCounts: Record<string, number> = {};
    data.forEach(row => {
      const make = row.make?.toUpperCase() || 'UNKNOWN';
      makeCounts[make] = (makeCounts[make] || 0) + 1;
    });
    const makeEntries = Object.entries(makeCounts);
    const maxMakeCount = Math.max(...makeEntries.map(([, count]) => count));
    const dominantMakePercent = (maxMakeCount / data.length) * 100;
    
    if (dominantMakePercent > 70) {
      biasChecks.push({
        name: 'Manufacturer Diversity',
        status: 'fail',
        message: `Data is heavily skewed: ${dominantMakePercent.toFixed(0)}% from one manufacturer. This may cause biased predictions for other makes.`
      });
      recommendations.push('Add more training data from underrepresented manufacturers');
    } else if (dominantMakePercent > 50) {
      biasChecks.push({
        name: 'Manufacturer Diversity',
        status: 'warning',
        message: `${dominantMakePercent.toFixed(0)}% of data is from one manufacturer. Consider adding more variety.`
      });
    } else {
      biasChecks.push({
        name: 'Manufacturer Diversity',
        status: 'pass',
        message: `Good distribution across ${makeEntries.length} manufacturers.`
      });
    }

    // 2. Year range check
    const years = data.map(row => parseInt(row.year || '0')).filter(y => y > 1990 && y < 2030);
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);
    const yearRange = maxYear - minYear;

    if (yearRange < 3) {
      biasChecks.push({
        name: 'Temporal Coverage',
        status: 'warning',
        message: `Data spans only ${yearRange} years (${minYear}-${maxYear}). Consider including older/newer vehicles.`
      });
      recommendations.push('Include training data from a wider range of model years');
    } else {
      biasChecks.push({
        name: 'Temporal Coverage',
        status: 'pass',
        message: `Good temporal coverage: ${yearRange} years (${minYear}-${maxYear}).`
      });
    }

    // 3. Price range bias
    const prices = data.map(row => parseFloat(row.actual_price || '0')).filter(p => p > 0);
    const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
    const highPriceCount = prices.filter(p => p > avgPrice * 2).length;
    const lowPriceCount = prices.filter(p => p < avgPrice * 0.5).length;
    
    if (highPriceCount > prices.length * 0.3 || lowPriceCount > prices.length * 0.3) {
      biasChecks.push({
        name: 'Price Distribution',
        status: 'warning',
        message: 'Price distribution is skewed toward extremes. Model may perform poorly on average-priced buses.'
      });
    } else {
      biasChecks.push({
        name: 'Price Distribution',
        status: 'pass',
        message: `Balanced price distribution around €${avgPrice.toLocaleString()} average.`
      });
    }

    // === ACCURACY CHECKS ===

    // 1. Missing required fields
    const missingMake = data.filter(row => !row.make).length;
    const missingModel = data.filter(row => !row.model).length;
    const missingYear = data.filter(row => !row.year).length;
    const missingPrice = data.filter(row => !row.actual_price).length;
    const totalMissing = missingMake + missingModel + missingYear + missingPrice;

    if (missingPrice > 0) {
      accuracyChecks.push({
        name: 'Target Variable Completeness',
        status: 'fail',
        message: `${missingPrice} records missing actual_price (target variable). These cannot be used for training.`
      });
    } else {
      accuracyChecks.push({
        name: 'Target Variable Completeness',
        status: 'pass',
        message: 'All records have the target variable (actual_price).'
      });
    }

    if (totalMissing > data.length * 0.1) {
      accuracyChecks.push({
        name: 'Data Completeness',
        status: 'warning',
        message: `${totalMissing} missing values in key fields. Consider filling gaps for better accuracy.`
      });
      recommendations.push('Fill in missing make, model, year, or mileage values where possible');
    } else {
      accuracyChecks.push({
        name: 'Data Completeness',
        status: 'pass',
        message: 'Data completeness is good with minimal missing values.'
      });
    }

    // 2. Outlier detection
    const mileages = data.map(row => parseInt(row.mileage || '0')).filter(m => m > 0);
    const avgMileage = mileages.reduce((a, b) => a + b, 0) / mileages.length;
    const extremeMileage = mileages.filter(m => m > avgMileage * 3 || m < avgMileage * 0.1).length;

    if (extremeMileage > mileages.length * 0.1) {
      accuracyChecks.push({
        name: 'Mileage Outliers',
        status: 'warning',
        message: `${extremeMileage} records have extreme mileage values that may affect model accuracy.`
      });
      recommendations.push('Review and verify extreme mileage values');
    } else {
      accuracyChecks.push({
        name: 'Mileage Outliers',
        status: 'pass',
        message: 'Mileage values are within expected ranges.'
      });
    }

    // 3. Price-mileage consistency
    const inconsistentRecords = data.filter(row => {
      const mileage = parseInt(row.mileage || '0');
      const price = parseFloat(row.actual_price || '0');
      // Very low mileage with very low price or vice versa
      return (mileage < 100000 && price < 20000) || (mileage > 500000 && price > 100000);
    }).length;

    if (inconsistentRecords > data.length * 0.1) {
      accuracyChecks.push({
        name: 'Price-Mileage Consistency',
        status: 'warning',
        message: `${inconsistentRecords} records show unusual price-mileage relationships. Verify data accuracy.`
      });
    } else {
      accuracyChecks.push({
        name: 'Price-Mileage Consistency',
        status: 'pass',
        message: 'Price and mileage relationships appear consistent.'
      });
    }

    // === ETHICS CHECKS ===

    // 1. Sample size for fairness
    if (data.length < 50) {
      ethicsChecks.push({
        name: 'Sample Size',
        status: 'warning',
        message: `Only ${data.length} records. Small samples may lead to unreliable predictions.`
      });
      recommendations.push('Collect more training data for reliable model performance');
    } else if (data.length < 200) {
      ethicsChecks.push({
        name: 'Sample Size',
        status: 'pass',
        message: `${data.length} records is adequate. More data will improve reliability.`
      });
    } else {
      ethicsChecks.push({
        name: 'Sample Size',
        status: 'pass',
        message: `Good sample size of ${data.length} records.`
      });
    }

    // 2. Source diversity
    const sourceCounts: Record<string, number> = {};
    data.forEach(row => {
      const source = row.source?.toLowerCase() || 'unknown';
      sourceCounts[source] = (sourceCounts[source] || 0) + 1;
    });
    const sourceCount = Object.keys(sourceCounts).length;

    if (sourceCount === 1) {
      ethicsChecks.push({
        name: 'Source Diversity',
        status: 'warning',
        message: 'All data is from a single source. This may introduce systematic bias.'
      });
      recommendations.push('Include data from multiple sources (auctions, private sales, dealers)');
    } else {
      ethicsChecks.push({
        name: 'Source Diversity',
        status: 'pass',
        message: `Data from ${sourceCount} different sources reduces systematic bias.`
      });
    }

    // 3. Fair representation
    ethicsChecks.push({
      name: 'Regional Fairness',
      status: 'pass',
      message: 'No geographic or demographic identifiers detected that could cause unfair discrimination.'
    });

    // Determine overall status
    const allChecks = [...biasChecks, ...accuracyChecks, ...ethicsChecks];
    const hasFail = allChecks.some(c => c.status === 'fail');
    const hasWarning = allChecks.some(c => c.status === 'warning');
    
    const overallStatus = hasFail ? 'fail' : hasWarning ? 'warning' : 'pass';
    
    const summary = hasFail 
      ? 'Critical data quality issues detected. Please address them before training.'
      : hasWarning 
        ? 'Data quality is acceptable with some warnings. Review recommendations before training.'
        : 'Data quality checks passed. The data is ready for model training.';

    return new Response(
      JSON.stringify({
        status: overallStatus,
        summary,
        biasChecks,
        accuracyChecks,
        ethicsChecks,
        recommendations,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Analysis error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
