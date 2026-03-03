import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useBranding } from './BrandingContext';

interface TranslationContextType {
  t: (key: string, fallback?: string) => string;
  language: string;
  setLanguage: (lang: string) => void;
  isLoading: boolean;
  availableLanguages: Array<{ code: string; name: string; nativeName: string }>;
  refetchTranslations: () => void;
}

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

// Comprehensive default English translations covering every UI surface
const defaultTranslations: Record<string, string> = {
  // ── Auth ──
  'auth.signin': 'Sign In',
  'auth.signup': 'Sign Up',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.forgotPassword': 'Forgot password?',
  'auth.securePortal': 'Secure Access Portal',
  'auth.licensedTo': 'Licensed to',
  'auth.resetPassword': 'Reset Password',
  'auth.confirmPassword': 'Confirm Password',
  'auth.signOut': 'Sign Out',
  'auth.newAccount': 'Create an account',
  'auth.haveAccount': 'Already have an account?',

  // ── Navigation (top-level) ──
  'nav.dashboard': 'Dashboard',
  'nav.valuation': 'Valuation',
  'nav.listBus': 'Valuation',
  'nav.comparables': 'Comparables',
  'nav.docs': 'Docs',
  'nav.reports': 'Reports',
  'nav.model': 'Models',
  'nav.training': 'Model Training',
  'nav.ml': 'ML Dashboard',
  'nav.settings': 'Settings',
  'nav.users': 'User Management',
  'nav.bulkUpload': 'Bulk Upload',
  'nav.scenarios': 'Scenario Analysis',
  'nav.reasonCodes': 'Reason Codes',
  'nav.api': 'API Documentation',

  // ── Navigation sub-items: Dashboard ──
  'nav.sub.overview': 'Overview',
  'nav.sub.assetInventory': 'Asset Inventory',

  // ── Navigation sub-items: Valuation ──
  'nav.sub.fetchFromUrl': 'Fetch from URL',
  'nav.sub.bulkValuation': 'Bulk Valuation',
  'nav.sub.manuallyEnter': 'Manually Enter',
  'nav.sub.fleetMode': 'Fleet Mode',
  'nav.sub.revalue': 'Revalue',
  'nav.sub.history': 'History',

  // ── Navigation sub-items: Comps ──
  'nav.sub.browse': 'Browse',
  'nav.sub.msrp': 'MSRP',
  'nav.sub.scraper': 'Scraper',
  'nav.sub.scrapeHistory': 'Scrape History',

  // ── Navigation sub-items: Docs ──
  'nav.sub.reasonCodes': 'Reason Codes',
  'nav.sub.apiResponse': 'API Response',
  'nav.sub.categories': 'Categories',
  'nav.sub.apiReference': 'API Reference',
  'nav.sub.apiTester': 'API Tester',
  'nav.sub.codeSnippets': 'Code Snippets',
  'nav.sub.endpoints': 'Endpoints',
  'nav.sub.rateLimits': 'Rate Limits',
  'nav.sub.webhooks': 'Webhooks',
  'nav.sub.capstone': 'Capstone',
  'nav.sub.architecture': 'Architecture',
  'nav.sub.walkthrough': 'Walkthrough',
  'nav.sub.academicRef': 'Academic Reference',
  'nav.sub.research': 'Research',
  'nav.sub.report': 'Report',

  // ── Navigation sub-items: Reports ──
  'nav.sub.analytics': 'Analytics',
  'nav.sub.mlPerf': 'ML Performance',
  'nav.sub.modelHistory': 'Model History',
  'nav.sub.scheduled': 'Scheduled',

  // ── Navigation sub-items: Models ──
  'nav.sub.train': 'Train',
  'nav.sub.trainingData': 'Training Data',
  'nav.sub.dataQuality': 'Data Quality',
  'nav.sub.trainingHistory': 'Training History',
  'nav.sub.importQuality': 'Import Quality',
  'nav.sub.vinQuality': 'VIN Quality',
  'nav.sub.distribution': 'Distribution',
  'nav.sub.temporalBias': 'Temporal Bias',
  'nav.sub.modelPerf': 'Model Performance',
  'nav.sub.accuracy': 'Accuracy',
  'nav.sub.import': 'Import',
  'nav.sub.manage': 'Manage',

  // ── Navigation sub-items: Settings ──
  'nav.sub.branding': 'Branding',
  'nav.sub.general': 'General',
  'nav.sub.alerts': 'Alerts',
  'nav.sub.users': 'Users',
  'nav.sub.features': 'Features',
  'nav.sub.versions': 'Versions',
  'nav.sub.about': 'About',

  // ── Common UI ──
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.edit': 'Edit',
  'common.loading': 'Loading...',
  'common.search': 'Search',
  'common.filter': 'Filter',
  'common.export': 'Export',
  'common.import': 'Import',
  'common.submit': 'Submit',
  'common.close': 'Close',
  'common.yes': 'Yes',
  'common.no': 'No',
  'common.actions': 'Actions',
  'common.status': 'Status',
  'common.date': 'Date',
  'common.price': 'Price',
  'common.year': 'Year',
  'common.mileage': 'Mileage',
  'common.back': 'Back',
  'common.next': 'Next',
  'common.previous': 'Previous',
  'common.refresh': 'Refresh',
  'common.download': 'Download',
  'common.upload': 'Upload',
  'common.view': 'View',
  'common.copy': 'Copy',
  'common.reset': 'Reset',
  'common.confirm': 'Confirm',
  'common.apply': 'Apply',
  'common.clear': 'Clear',
  'common.all': 'All',
  'common.none': 'None',
  'common.active': 'Active',
  'common.inactive': 'Inactive',
  'common.pending': 'Pending',
  'common.completed': 'Completed',
  'common.failed': 'Failed',
  'common.error': 'Error',
  'common.success': 'Success',
  'common.warning': 'Warning',
  'common.info': 'Info',
  'common.total': 'Total',
  'common.average': 'Average',
  'common.min': 'Min',
  'common.max': 'Max',
  'common.count': 'Count',
  'common.noData': 'No data available',
  'common.noResults': 'No results found',
  'common.showMore': 'Show more',
  'common.showLess': 'Show less',
  'common.selectAll': 'Select all',
  'common.deselectAll': 'Deselect all',
  'common.sortBy': 'Sort by',
  'common.filterBy': 'Filter by',
  'common.page': 'Page',
  'common.of': 'of',
  'common.rows': 'rows',
  'common.perPage': 'per page',
  'common.showing': 'Showing',
  'common.to': 'to',
  'common.results': 'results',
  'common.created': 'Created',
  'common.updated': 'Updated',
  'common.description': 'Description',
  'common.name': 'Name',
  'common.type': 'Type',
  'common.value': 'Value',
  'common.details': 'Details',
  'common.overview': 'Overview',
  'common.settings': 'Settings',
  'common.enabled': 'Enabled',
  'common.disabled': 'Disabled',
  'common.required': 'Required',
  'common.optional': 'Optional',
  'common.advanced': 'Advanced',
  'common.basic': 'Basic',
  'common.version': 'Version',
  'common.source': 'Source',
  'common.target': 'Target',
  'common.selected': 'Selected',
  'common.remove': 'Remove',
  'common.add': 'Add',
  'common.new': 'New',
  'common.update': 'Update',

  // ── Dashboard ──
  'dashboard.title': 'Dashboard',
  'dashboard.welcome': 'Welcome back',
  'dashboard.overviewDescription': "Here's an overview of your bus valuation operations",
  'dashboard.assetsMatchingFilters': 'assets matching filters',
  'dashboard.totalRecords': 'Total Records',
  'dashboard.avgPrice': 'Average Price',
  'dashboard.dataSources': 'Data Sources',
  'dashboard.qualityScore': 'Quality Score',
  'dashboard.platformOverview': 'Platform Overview',
  'dashboard.assetInventory': 'Asset Inventory',
  'dashboard.activitySummary': 'Activity Summary',
  'dashboard.recentValuations': 'Recent Valuations',
  'dashboard.featureExplorer': 'Feature Explorer',
  'dashboard.explore': 'Explore',
  'dashboard.resume': 'Resume',
  'dashboard.allExplored': 'All features explored!',
  'dashboard.nextUp': 'Next Up',
  'dashboard.explored': 'Explored',
  'dashboard.statsGrid': 'Statistics',
  'dashboard.exportData': 'Export Data',
  'dashboard.searchPlaceholder': 'Search buses...',
  'dashboard.advancedFilters': 'Advanced Filters',
  'dashboard.clearFilters': 'Clear Filters',
  'dashboard.valuateSelected': 'Valuate Selected',
  'dashboard.viewDetails': 'View Details',
  'dashboard.noAssets': 'No assets found',
  'dashboard.totalAssets': 'Total Assets',
  'dashboard.pendingValuations': 'Pending Valuations',
  'dashboard.completedValuations': 'Completed Valuations',
  'dashboard.inventoryCount': 'Inventory Count',
  'dashboard.modelAccuracy': 'Model Accuracy',
  'dashboard.dataQuality': 'Data Quality',

  // ── Valuation ──
  'valuation.title': 'Bus Valuation',
  'valuation.fetchUrl': 'Fetch from URL',
  'valuation.fetchUrlDesc': 'Enter a listing URL to automatically populate bus details',
  'valuation.bulkValuation': 'Bulk Valuation',
  'valuation.bulkValuationDesc': 'Upload a CSV file to valuate multiple buses at once',
  'valuation.manualEntry': 'Manual Entry',
  'valuation.manualEntryDesc': 'Manually enter bus details for valuation',
  'valuation.fleetMode': 'Fleet Mode',
  'valuation.fleetModeDesc': 'Select multiple buses from inventory for fleet valuation',
  'valuation.revalue': 'Revalue',
  'valuation.revalueDesc': 'Bulk recalculate valuations with current model',
  'valuation.history': 'Valuation History',
  'valuation.historyDesc': 'View past valuations and track price changes',
  'valuation.result': 'Valuation Result',
  'valuation.recommendedPrice': 'Recommended Price',
  'valuation.reservePrice': 'Reserve Price',
  'valuation.startingBid': 'Starting Bid',
  'valuation.confidenceScore': 'Confidence Score',
  'valuation.priceBreakdown': 'Price Breakdown',
  'valuation.reasonCodes': 'Reason Codes',
  'valuation.comparables': 'Comparables Used',
  'valuation.adjustments': 'Adjustments',
  'valuation.marketPosition': 'Market Position',
  'valuation.runValuation': 'Run Valuation',
  'valuation.calculating': 'Calculating...',
  'valuation.busDetails': 'Bus Details',
  'valuation.enterVin': 'Enter VIN',
  'valuation.brand': 'Brand / Make',
  'valuation.model': 'Model',
  'valuation.yearOfManufacture': 'Year of Manufacture',
  'valuation.mileageKm': 'Mileage (km)',
  'valuation.euroNorm': 'Euro Norm',
  'valuation.heightMeters': 'Height (meters)',
  'valuation.enginePowerKw': 'Engine Power (kW)',
  'valuation.conditionRating': 'Condition Rating',
  'valuation.serviceHistory': 'Service History',
  'valuation.serviceHistoryFull': 'Full',
  'valuation.serviceHistoryPartial': 'Partial',
  'valuation.serviceHistoryNone': 'None',
  'valuation.toBeSccrapped': 'To be scrapped',
  'valuation.vehicleCondition': 'Vehicle Condition',
  'valuation.seats': 'Seats',
  'valuation.standingPlaces': 'Standing Places',
  'valuation.fuelType': 'Fuel Type',
  'valuation.transmission': 'Transmission',
  'valuation.additionalAttributes': 'Additional Attributes',
  'valuation.imageUpload': 'Upload Image',
  'valuation.aiEnhance': 'AI Enhance',
  'valuation.scenarioComparison': 'Scenario Comparison',
  'valuation.multiScenario': 'Multi-Scenario Analysis',
  'valuation.exportPdf': 'Export PDF',
  'valuation.saveToInventory': 'Save to Inventory',
  'valuation.newValuation': 'New Valuation',
  'valuation.clearForm': 'Clear Form',
  'valuation.fetchingData': 'Fetching bus data...',
  'valuation.sellerProfile': 'Seller Profile',
  'valuation.buyerPersona': 'Buyer Persona',
  'valuation.noHistory': 'No valuation history found',
  'valuation.recalculate': 'Recalculate',
  'valuation.batchRecalculate': 'Batch Recalculate',

  // ── Comparables ──
  'comparables.title': 'Comparables Database',
  'comparables.description': 'Scraped bus listings from EU auction sites for ML training',
  'comparables.browse': 'Browse Data',
  'comparables.scrape': 'Site Scraper',
  'comparables.jobs': 'Scrape History',
  'comparables.schedule': 'Schedule Settings',
  'comparables.dedup': 'Deduplication',
  'comparables.msrp': 'MSRP Database',
  'comparables.msrpDesc': 'Original selling prices for depreciation calculations',
  'comparables.totalComparables': 'Total Comparables',
  'comparables.sourceSites': 'Source Sites',
  'comparables.avgQuality': 'Average Quality',
  'comparables.lastScraped': 'Last Scraped',
  'comparables.startScrape': 'Start Scrape',
  'comparables.stopScrape': 'Stop Scrape',
  'comparables.scrapeInProgress': 'Scrape in progress...',
  'comparables.noComparables': 'No comparables found',
  'comparables.runDedup': 'Run Deduplication',
  'comparables.duplicatesFound': 'Duplicates Found',
  'comparables.scheduleEnabled': 'Schedule Enabled',
  'comparables.cronExpression': 'Cron Expression',
  'comparables.maxPages': 'Max Pages',
  'comparables.sitesToScrape': 'Sites to Scrape',

  // ── Reason Codes ──
  'reasonCodes.title': 'Reason Codes Wiki',
  'reasonCodes.description': 'Complete reference of all pricing adjustment codes',
  'reasonCodes.code': 'Code',
  'reasonCodes.category': 'Category',
  'reasonCodes.impactType': 'Impact Type',
  'reasonCodes.priceImpact': 'Price Impact',
  'reasonCodes.confidence': 'Confidence',
  'reasonCodes.mlWeight': 'ML Weight',
  'reasonCodes.examples': 'Examples',
  'reasonCodes.dataRequired': 'Data Required',
  'reasonCodes.addCode': 'Add Code',
  'reasonCodes.editCode': 'Edit Code',
  'reasonCodes.apiResponse': 'API Response Structure',
  'reasonCodes.categories': 'Categories',
  'reasonCodes.increase': 'Increase',
  'reasonCodes.decrease': 'Decrease',
  'reasonCodes.neutral': 'Neutral',

  // ── API Documentation ──
  'api.title': 'API Documentation',
  'api.description': 'Complete API reference for the Bus Valuation Engine',
  'api.tester': 'Interactive API Tester',
  'api.codeSnippets': 'Code Snippets',
  'api.endpoints': 'Endpoint Reference',
  'api.rateLimits': 'Best Practices & Rate Limits',
  'api.webhooks': 'Webhooks',
  'api.authentication': 'Authentication',
  'api.requestBody': 'Request Body',
  'api.responseBody': 'Response Body',
  'api.tryItOut': 'Try it out',
  'api.sendRequest': 'Send Request',
  'api.response': 'Response',
  'api.headers': 'Headers',
  'api.parameters': 'Parameters',
  'api.baseUrl': 'Base URL',

  // ── Capstone / Documentation ──
  'capstone.title': 'Capstone Hub',
  'capstone.architecture': 'System Architecture',
  'capstone.walkthrough': 'Feature Walkthrough',
  'capstone.academicRef': 'Academic Reference',
  'capstone.research': 'Research Insights',
  'capstone.report': 'Capstone Report',
  'capstone.exportReport': 'Export Report',
  'capstone.algorithmOverview': 'Algorithm Overview',
  'capstone.pricingFactors': 'Pricing Factors',
  'capstone.modelPerformance': 'Model Performance',

  // ── Reports ──
  'reports.title': 'Reports',
  'reports.analytics': 'Analytics Reports',
  'reports.mlPerformance': 'ML Performance Reports',
  'reports.scheduled': 'Scheduled Reports',
  'reports.valuation': 'Valuation Reports',
  'reports.valuationHistory': 'Valuation History',
  'reports.generateReport': 'Generate Report',
  'reports.scheduleReport': 'Schedule Report',
  'reports.reportType': 'Report Type',
  'reports.frequency': 'Frequency',
  'reports.recipients': 'Recipients',
  'reports.lastSent': 'Last Sent',
  'reports.nextRun': 'Next Run',
  'reports.daily': 'Daily',
  'reports.weekly': 'Weekly',
  'reports.monthly': 'Monthly',
  'reports.deleteReport': 'Delete Report',
  'reports.noReports': 'No reports scheduled',

  // ── Models / Training ──
  'models.title': 'Model Hub',
  'models.training': 'Training',
  'models.analytics': 'Analytics',
  'models.import': 'Import',
  'models.trainingData': 'Training Data',
  'models.dataQuality': 'Data Quality',
  'models.trainingHistory': 'Training History',
  'models.startTraining': 'Start Training',
  'models.trainingInProgress': 'Training in progress...',
  'models.modelVersion': 'Model Version',
  'models.accuracy': 'Accuracy',
  'models.mae': 'MAE',
  'models.rmse': 'RMSE',
  'models.rSquared': 'R²',
  'models.dataPoints': 'Data Points',
  'models.trainedAt': 'Trained At',
  'models.isActive': 'Active Model',
  'models.promote': 'Promote',
  'models.importData': 'Import Data',
  'models.manageData': 'Manage Data',
  'models.importHistory': 'Import History',
  'models.uploadCsv': 'Upload CSV',
  'models.fileName': 'File Name',
  'models.totalRows': 'Total Rows',
  'models.successCount': 'Success',
  'models.errorCount': 'Errors',
  'models.skippedCount': 'Skipped',
  'models.revert': 'Revert',
  'models.distribution': 'Distribution',
  'models.temporalBias': 'Temporal Bias',
  'models.importQuality': 'Import Quality',
  'models.vinQuality': 'VIN Quality',
  'models.modelPerformance': 'Model Performance',
  'models.accuracyTracker': 'Accuracy Tracker',
  'models.correlationHeatmap': 'Correlation Heatmap',
  'models.featureImportance': 'Feature Importance',
  'models.featureGap': 'Feature Gap Analysis',
  'models.bulkUpload': 'Bulk Upload',
  'models.dataFilter': 'Data Quality Filter',

  // ── Settings ──
  'settings.title': 'Settings',
  'settings.branding': 'Branding',
  'settings.branding.description': 'Customize app appearance and branding',
  'settings.branding.appName': 'Application Name',
  'settings.branding.clientName': 'Client Name',
  'settings.branding.tagline': 'Tagline',
  'settings.branding.loginDescription': 'Login Page Description',
  'settings.branding.logo': 'Logo',
  'settings.branding.favicon': 'Favicon',
  'settings.branding.uploadLogo': 'Upload Logo',
  'settings.branding.uploadFavicon': 'Upload Favicon',
  'settings.branding.language': 'Default Language',
  'settings.branding.runTranslation': 'Run Translation Sync',
  'settings.branding.translationDescription': 'Sync all app text to the translation database',
  'settings.general': 'General Settings',
  'settings.notifications': 'Notification Settings',
  'settings.notifications.emailAlerts': 'Email Alerts',
  'settings.notifications.weeklyDigest': 'Weekly Digest',
  'settings.notifications.priceAlerts': 'Price Alerts',
  'settings.users': 'User Management',
  'settings.users.invite': 'Invite User',
  'settings.users.role': 'Role',
  'settings.users.admin': 'Admin',
  'settings.users.user': 'User',
  'settings.users.superuser': 'Superuser',
  'settings.users.resetPassword': 'Reset Password',
  'settings.users.deactivate': 'Deactivate',
  'settings.features': 'Feature Flags',
  'settings.versions': 'Version History',
  'settings.about': 'About',
  'settings.about.developmentLog': 'Development Log',
  'settings.about.storageUsage': 'Storage Usage',
  'settings.description': 'Configure your valuation engine preferences',
  'settings.defaultCurrency': 'Default Currency',
  'settings.defaultRegion': 'Default Region',
  'settings.navLayout': 'Navigation Layout',
  'settings.navLayoutDesc': 'Choose how the menu is displayed on desktop',
  'settings.navSubMenus': 'Navigation Sub-Menus',
  'settings.navSubMenusDesc': 'Show tab shortcuts in navigation items',
  'settings.theme': 'Theme',
  'settings.theme.name': 'Theme Name',
  'settings.theme.description': 'Theme Description',
  'settings.theme.colors': 'Colors',
  'settings.theme.fonts': 'Fonts',
  'settings.theme.borderRadius': 'Border Radius',
  'settings.theme.apply': 'Apply Theme',
  'settings.theme.create': 'Create Theme',
  'settings.theme.import': 'Import from URL',
  'settings.demoSettings': 'Demo Settings',
  'settings.demoSteps': 'Feature Steps',

  // ── Table Headers (shared) ──
  'table.make': 'Make',
  'table.model': 'Model',
  'table.year': 'Year',
  'table.mileage': 'Mileage',
  'table.price': 'Price',
  'table.condition': 'Condition',
  'table.euroNorm': 'Euro Norm',
  'table.vin': 'VIN',
  'table.status': 'Status',
  'table.date': 'Date',
  'table.source': 'Source',
  'table.actions': 'Actions',
  'table.confidence': 'Confidence',
  'table.reserve': 'Reserve',
  'table.startingBid': 'Starting Bid',
  'table.seats': 'Seats',
  'table.kw': 'kW',
  'table.height': 'Height',
  'table.fuel': 'Fuel',
  'table.transmission': 'Transmission',
  'table.country': 'Country',
  'table.region': 'Region',
  'table.quality': 'Quality',
  'table.priceEur': 'Price (EUR)',
  'table.askingPrice': 'Asking Price',
  'table.sourceSite': 'Source Site',
  'table.scrapedAt': 'Scraped At',
  'table.pagesScraped': 'Pages',
  'table.itemsFound': 'Items Found',
  'table.itemsSaved': 'Items Saved',
  'table.duration': 'Duration',
  'table.createdAt': 'Created At',
  'table.updatedAt': 'Updated At',

  // ── Dropdowns / Select Options ──
  'dropdown.all': 'All',
  'dropdown.pending': 'Pending',
  'dropdown.valued': 'Valued',
  'dropdown.sold': 'Sold',
  'dropdown.recentAdded': 'Recently Added',
  'dropdown.recentValuations': 'Recent Valuations',
  'dropdown.reserveHigh': 'Reserve: High to Low',
  'dropdown.reserveLow': 'Reserve: Low to High',
  'dropdown.startingHigh': 'Starting Bid: High to Low',
  'dropdown.startingLow': 'Starting Bid: Low to High',
  'dropdown.mileageHigh': 'Mileage: High to Low',
  'dropdown.mileageLow': 'Mileage: Low to High',
  'dropdown.conditionHigh': 'Condition: Best First',
  'dropdown.conditionLow': 'Condition: Worst First',
  'dropdown.nameAz': 'Name: A to Z',
  'dropdown.nameZa': 'Name: Z to A',
  'dropdown.recentScraped': 'Recently Scraped',
  'dropdown.priceHigh': 'Price: High → Low',
  'dropdown.priceLow': 'Price: Low → High',
  'dropdown.yearNew': 'Year: Newest First',
  'dropdown.yearOld': 'Year: Oldest First',
  'dropdown.qualityHigh': 'Quality: Best First',
  'dropdown.qualityLow': 'Quality: Worst First',
  'dropdown.allSources': 'All Sources',

  // ── Comparables Browse ──
  'comparables.scrapedComparables': 'Scraped Comparables',
  'comparables.recordsMatchingFilters': 'records matching filters',
  'comparables.exportCsv': 'Export CSV',
  'comparables.exportToTraining': 'Export to Training',
  'comparables.resetProcessed': 'Reset Processed',
  'comparables.searchPlaceholder': 'Search by make, model, title...',
  'comparables.filters': 'Filters',
  'comparables.clearAll': 'Clear all',
  'comparables.advancedFilters': 'Advanced Filters',

  // ── ValuationResult ──
  'valuation.originalMsrp': 'Original MSRP',
  'valuation.newListPrice': 'New list price',
  'valuation.startingPrice': 'Starting Price',
  'valuation.openingBid': 'Opening bid',
  'valuation.hiddenMinimum': 'Hidden minimum',
  'valuation.buyNowPrice': 'Buy Now / Auction End Price',
  'valuation.instantPurchase': 'Instant purchase',
  'valuation.ofReserve': 'of reserve',
  'valuation.pricingStrategyComparison': 'Pricing Strategy Comparison',
  'valuation.priceCalculationBreakdown': 'Price Calculation Breakdown',
  'valuation.baselinePrice': 'Baseline Price',
  'valuation.applyAdjustments': 'Apply Adjustments',
  'valuation.finalPrices': 'Final Prices',
  'valuation.formulaLabel': 'Formula',
  'valuation.whyThisPrice': 'Why This Price?',
  'valuation.comparableSales': 'Comparable Sales',
  'valuation.realTransactions': 'Real transactions from your database',
  'valuation.recentTransactions': 'Recent transactions supporting this valuation',
  'valuation.noMatchingData': 'No matching data - using estimates',
  'valuation.confidence': 'Confidence',
  'valuation.dataPoints': 'Data Points',
  'valuation.matchingSales': 'matching sales',
  'valuation.recordsAvailable': 'records available',
  'valuation.demand': 'Demand',
  'valuation.competition': 'Competition',
  'valuation.inspectorOverridesActive': 'Inspector overrides active — prices below reflect your adjustments',
  'valuation.scrapVehicle': 'Scrap Vehicle',
  'valuation.scrapDesc': 'This vehicle is flagged for scrap sale. Valuation reflects flat-rate scrap pricing (€800–€1,500) rather than market value.',
  'valuation.dualStrategyTitle': 'Dual-Strategy Pricing Comparison',

  // ── MarketPositionChart ──
  'market.position': 'Market Position',
  'market.listings': 'listings',
  'market.basedOn': 'Based on',
  'market.comparableListings': 'comparable listings from database',
  'market.whereValuationSits': 'Where this valuation sits in the current market',
  'market.yourPricePosition': 'Your Price Position',
  'market.percentile': 'th percentile',
  'market.budgetTier': 'Budget Tier',
  'market.valueSegment': 'Value Segment',
  'market.midMarket': 'Mid-Market',
  'market.premiumTier': 'Premium Tier',
  'market.insufficientData': 'Insufficient market data for distribution analysis',
  'market.addMoreComparables': 'Add more comparable sales to enable this feature',

  // ── PriceAdjustmentControls ──
  'priceAdj.title': 'Price Adjustment Controls',
  'priceAdj.researchNote': 'Based on Han et al. (2021) research: Lower reserves attract more bidders (Competition Effect), while higher reserves anchor bidder expectations (Reference Price Effect).',
  'priceAdj.mlValuation': 'ML Valuation',
  'priceAdj.fixed': 'Fixed',
  'priceAdj.sellerAsk': 'Seller Ask',
  'priceAdj.reserve': 'Reserve',
  'priceAdj.starting': 'Starting',
  'priceAdj.saleProb': 'Sale Prob.',
  'priceAdj.bidders': 'Bidders',
  'priceAdj.reservePriceRatio': 'Reserve Price Ratio',
  'priceAdj.ofMLValuation': 'of ML Valuation',
  'priceAdj.competition': 'Competition',
  'priceAdj.reference': 'Reference',
  'priceAdj.premium': 'Premium',
  'priceAdj.startingPriceRatio': 'Starting Price Ratio',
  'priceAdj.ofReservePrice': 'of Reserve Price',
  'priceAdj.highVolume': 'High Volume',
  'priceAdj.balanced': 'Balanced',
  'priceAdj.cautious': 'Cautious',
  'priceAdj.priceFlowAnalysis': 'Price Flow Analysis',
  'priceAdj.reserveRatio': 'Reserve Ratio',
  'priceAdj.startRatio': 'Start Ratio',
  'priceAdj.researchInsight': 'Research Insight',

  // ── FeatureInfluencePanel ──
  'feature.influenceAnalysis': 'Feature Influence Analysis',
  'feature.byInfluenceLevel': 'By Influence Level',
  'feature.byCategory': 'By Category',
  'feature.definiteInfluence': 'Definite Influence',
  'feature.partialInfluence': 'Partial Influence',
  'feature.minimalInfluence': 'Minimal Influence',
  'feature.impact5000': '€5,000+ impact',
  'feature.impact1000': '€1,000-5,000 impact',
  'feature.impactLow': '<€1,000 impact',
  'feature.noFactorsDefinite': 'No factors with definite influence',
  'feature.noFactorsPartial': 'No factors with partial influence',
  'feature.noFactorsMinimal': 'No factors with minimal influence',
  'feature.mlValuation': 'ML Valuation',
  'feature.afterAllFactors': 'After all factors applied',
  'feature.netFactorImpact': 'Net Factor Impact',
  'feature.cumulativeAdjustments': 'Cumulative € adjustments',
  'feature.predictorsUsed': 'Predictors Used',
  'feature.mlFeatures': 'ML features',
  'feature.coreAttributes': 'Core Attributes',
  'feature.technicalSpecs': 'Technical Specifications',
  'feature.conditionHistory': 'Condition & History',
  'feature.convenienceFeatures': 'Convenience Features',
  'feature.marketContext': 'Market Context',

  // ── ScenarioComparison ──
  'scenario.title': 'Scenario Comparison',
  'scenario.tooltip': 'Compare how different seller urgency and buyer markets affect the recommended price.',
  'scenario.whyIncrease': 'Why the increase?',
  'scenario.whyDecrease': 'Why the decrease?',
  'scenario.minimalChange': 'Minimal change detected between scenarios.',
  'scenario.range': 'Range',

  // ── DataQualityFilter ──
  'dataQuality.totalRecords': 'Total Records',
  'dataQuality.mlReady': 'ML Ready',
  'dataQuality.badData': 'Bad Data (Excluded)',
  'dataQuality.avgQualityScore': 'Avg Quality Score',
  'dataQuality.showOnlyMLReady': 'Show Only ML-Ready Data',
  'dataQuality.showOnlyBadData': 'Show Only Bad Data (with suggestions)',
  'dataQuality.showing': 'Showing',
  'dataQuality.of': 'of',
  'dataQuality.records': 'records',
  'dataQuality.minorIssues': 'Minor Issues',
  'dataQuality.notMLReady': 'Not ML Ready',
  'dataQuality.dataQualityIssues': 'Data Quality Issues',
  'dataQuality.suggestedCorrections': 'Suggested Corrections (System Assumptions)',
  'dataQuality.applyCorrection': 'Apply',

  // ── BulkApplyCorrectionsDialog ──
  'bulkCorrections.title': 'Bulk Apply Corrections',
  'bulkCorrections.description': 'Review and apply system-suggested corrections to multiple records at once.',
  'bulkCorrections.recordsWithIssues': 'Records with issues',
  'bulkCorrections.totalCorrections': 'Total corrections',
  'bulkCorrections.selectedToApply': 'Selected to apply',
  'bulkCorrections.reviewWarning': 'Review before applying',
  'bulkCorrections.warningText': 'These are system-estimated values. While based on historical data and market patterns, they may not be perfectly accurate. Consider reviewing critical records individually.',
  'bulkCorrections.selectAll': 'Select all',
  'bulkCorrections.applyCorrections': 'Apply',
  'bulkCorrections.applying': 'Applying...',

  // ── Tooltips & Descriptions ──
  'tooltip.confidenceScore': 'How confident the model is in this valuation',
  'tooltip.reservePrice': 'Minimum price the seller should accept',
  'tooltip.startingBid': 'Suggested opening bid for auction',
  'tooltip.conditionRating': 'Rate the overall condition from 1 (poor) to 10 (excellent)',
  'tooltip.serviceHistory': 'Type of service records available',
  'tooltip.euroNorm': 'European emission standard classification',
  'tooltip.mlWeight': 'Weight given to this factor in the ML model',

  // ── Notifications / Toasts ──
  'toast.saved': 'Changes saved successfully',
  'toast.error': 'An error occurred',
  'toast.deleted': 'Successfully deleted',
  'toast.copied': 'Copied to clipboard',
  'toast.exported': 'Export completed',
  'toast.imported': 'Import completed',
  'toast.valuationComplete': 'Valuation completed',
  'toast.trainingComplete': 'Training completed',
  'toast.syncComplete': 'Translation sync completed',
  'toast.uploadComplete': 'Upload completed',

  // ── Buttons (specific) ──
  'button.runValuation': 'Run Valuation',
  'button.startTraining': 'Start Training',
  'button.exportPdf': 'Export as PDF',
  'button.exportCsv': 'Export as CSV',
  'button.importCsv': 'Import CSV',
  'button.addNew': 'Add New',
  'button.viewAll': 'View All',
  'button.runSync': 'Run Translation Sync',
  'button.syncing': 'Syncing Translations...',
  'button.saveSettings': 'Save Settings',
  'button.inviteUser': 'Invite User',
  'button.resetPassword': 'Reset Password',
  'button.applyTheme': 'Apply Theme',
  'button.createTheme': 'Create Theme',
  'button.startScrape': 'Start Scrape',
  'button.runDedup': 'Run Deduplication',
  'button.scheduleReport': 'Schedule Report',
  'button.generateReport': 'Generate Report',
  'button.clearForm': 'Clear Form',
  'button.fetchData': 'Fetch Data',
  'button.recalculate': 'Recalculate',
  'button.promote': 'Promote to Active',
  'button.revert': 'Revert Import',
  'button.tryAgain': 'Try Again',

  // ── Misc / Feature Explorer ──
  'feature.explorer': 'Feature Explorer',
  'feature.explored': 'explored',
  'feature.remaining': 'remaining',
  'feature.progress': 'Progress',
  'feature.startExploring': 'Start Exploring',

  // ── Demo ──
  'demo.title': 'Interactive Demo',
  'demo.start': 'Start Demo',
  'demo.stop': 'Stop Demo',
  'demo.pause': 'Pause',
  'demo.resume': 'Resume',
  'demo.skip': 'Skip Step',
  'demo.settings': 'Demo Settings',

  // ── Profile ──
  'profile.title': 'Profile Settings',
  'profile.description': 'Manage your personal information and preferences',
  'profile.displayName': 'Display Name',
  'profile.firstName': 'First Name',
  'profile.lastName': 'Last Name',
  'profile.email': 'Email Address',
  'profile.location': 'Location',
  'profile.bio': 'Bio',
  'profile.avatar': 'Avatar',
  'profile.changeAvatar': 'Change Avatar',
  'profile.profilePicture': 'Profile Picture',
  'profile.uploadPhotoDesc': 'Upload a photo to personalize your account',
  'profile.personalInfo': 'Personal Information',
  'profile.updateNameDesc': 'Update your name and display preferences',
  'profile.changePassword': 'Change Password',
  'profile.updatePasswordDesc': 'Update your account password',
  'profile.currentPassword': 'Current Password',
  'profile.newPassword': 'New Password',
  'profile.confirmNewPassword': 'Confirm New Password',

  // ── Data Management ──
  'data.deleteAll': 'Delete All',
  'data.globalReset': 'Global Reset',
  'data.confirmDelete': 'Type to confirm deletion',
  'data.deleteWarning': 'This action cannot be undone',
  'data.exportAll': 'Export All Data',
  'data.importData': 'Import Data',

  // ── Auction History ──
  'auction.title': 'Auction History',
  'auction.vin': 'VIN',
  'auction.saleEvent': 'Sale Event',
  'auction.auctionDate': 'Auction Date',
  'auction.listingPrice': 'Listing Price',
  'auction.finalPrice': 'Final Price',
  'auction.sold': 'Sold',
  'auction.unsold': 'Unsold',
  'auction.assetsInEvent': 'Assets in Event',
  'auction.pricePerUnit': 'Price Per Unit',

  // ── Guided Tour ──
  'tour.welcome': 'Welcome',
  'tour.startTour': 'Start Tour',
  'tour.endTour': 'End Tour',
  'tour.nextStep': 'Next',
  'tour.prevStep': 'Previous',
  'tour.skip': 'Skip Tour',

  // ── Seller / Buyer ──
  'seller.orgName': 'Organization Name',
  'seller.urgencyScore': 'Urgency Score',
  'seller.storageCost': 'Storage Cost / Day',
  'seller.deadline': 'Liquidation Deadline',
  'buyer.region': 'Region',
  'buyer.maxBudget': 'Maximum Budget',
  'buyer.euroStandard': 'Target Euro Standard',
  'buyer.shippingSensitivity': 'Shipping Sensitivity',

  // ── Pagination ──
  'pagination.first': 'First',
  'pagination.last': 'Last',
  'pagination.next': 'Next',
  'pagination.previous': 'Previous',
  'pagination.showing': 'Showing',
  'pagination.of': 'of',
  'pagination.entries': 'entries',

  // ── Docs ──
  'docs.title': 'Documentation',
  'docs.description': 'Reference guides for reason codes, API integration, and academic research',

  // ── Models Hub ──
  'models.hubDescription': 'Train, monitor, and improve your valuation model',

  // ── Auth extras ──
  'auth.setNewPassword': 'Set New Password',
  'auth.enterNewPassword': 'Enter your new password below',
  'auth.backToSignIn': 'Back to Sign In',
  'auth.checkEmailForReset': 'Check your email for the reset link',
  'auth.enterEmailForReset': 'Enter your email to receive a reset link',
  'auth.sendResetLink': 'Send Reset Link',
  'auth.createAccount': 'Create Account',

  // ── Valuation extras ──
  'valuation.howToAdd': 'How would you like to add bus details?',
  'valuation.howToAddDesc': 'Fetch from a listing URL for the fastest experience, or enter details manually.',
  'valuation.autoExtract': 'Auto-extract details',
  'valuation.multipleVehicles': 'Multiple vehicles',
  'valuation.typeAllDetails': 'Type all details',

  // ── Reports extras ──
  'reports.description': 'Central hub for analytics, ML performance tracking, and scheduled reports.',

  // ── ML Dashboard ──
  'ml.dashboardTitle': 'ML Training Dashboard',
  'ml.dashboardDesc': 'Visualize training data quality, bias analysis, and model performance metrics',
  'ml.last7Days': 'Last 7 Days',
  'ml.last30Days': 'Last 30 Days',
  'ml.last90Days': 'Last 90 Days',
  'ml.allTime': 'All Time',
  'ml.recordsInSelection': 'records in selection',
  'ml.modelVersions': 'Model Versions',
  'ml.trainedModels': 'trained models',
  'ml.noModelTrained': 'No model trained',

  // ── Model Training extras ──
  'models.trainDescription': 'Train and manage your valuation model with new data',
  'models.trainNewModel': 'Train New Model',
  'models.trainNewModelDesc': 'Use all available training data to create an improved model version',
  'models.saleOutcomes': 'Sale Outcomes',
  'models.addTrainingData': 'Add Training Data',
  'models.errorMetrics': 'Error Metrics',

  // ── Import ──
  'import.title': 'Unified Data Import',
  'import.description': 'Import historical auction data or ML training feedback in one unified workflow.',
  'import.cancelImport': 'Cancel Import',

  // ── Reason Codes extras ──
  'reasonCodes.wikiDesc': 'Documentation for valuation reason codes, transparency data, and API response structure. These codes explain pricing decisions for audit and explainability purposes.',

  // ── Valuation Detail extras ──
  'valuation.notFound': 'Valuation Not Found',
  'valuation.notFoundDesc': 'The requested valuation could not be found.',
  'valuation.backToDashboard': 'Back to Dashboard',
  'valuation.recalculateFactors': 'Recalculate Factors',
  'valuation.refreshValuation': 'Refresh Valuation',

  // ── Bulk Valuation ──
  'bulk.title': 'Bulk Valuation',
  'bulk.description': 'Upload a CSV, paste multiple URLs, or enter listing data to valuate multiple buses at once.',
  'bulk.backToValuation': 'Back to Valuation',

  // ── User Management extras ──
  'users.description': 'Manage users, roles, and view audit logs',
  'users.totalUsers': 'Total Users',
  'users.administrators': 'Administrators',
  'users.auditEvents': 'Audit Events',
  'users.auditLogs': 'Audit Logs',

  // ── 404 ──
  'notFound.message': 'Oops! Page not found',
  'notFound.returnHome': 'Return to Home',
};

export function TranslationProvider({ children }: { children: ReactNode }) {
  const { branding } = useBranding();
  const [language, setLanguageState] = useState<string>('en');
  const queryClient = useQueryClient();

  // Sync language with branding default — always follow branding when it changes
  useEffect(() => {
    if (branding?.default_language) {
      setLanguageState(branding.default_language);
      localStorage.setItem('preferred_language', branding.default_language);
    }
  }, [branding?.default_language]);

  const setLanguage = useCallback((lang: string) => {
    setLanguageState(lang);
    localStorage.setItem('preferred_language', lang);
  }, []);

  // Fetch available languages
  const { data: languages } = useQuery({
    queryKey: ['supported-languages'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('supported_languages')
        .select('language_code, language_name, native_name')
        .eq('is_active', true)
        .order('language_name');
      
      if (error) throw error;
      return data.map(l => ({
        code: l.language_code,
        name: l.language_name,
        nativeName: l.native_name,
      }));
    },
  });

  // Fetch translations for current language
  const { data: translations, isLoading, refetch } = useQuery({
    queryKey: ['translations', language],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('translations')
        .select('translation_key, translation_value')
        .eq('language_code', language);
      
      if (error) throw error;
      
      const translationMap: Record<string, string> = {};
      data?.forEach(t => {
        translationMap[t.translation_key] = t.translation_value;
      });
      return translationMap;
    },
    enabled: language !== 'en', // Only fetch if not English (default)
  });

  const t = useCallback((key: string, fallback?: string): string => {
    // For English, use default translations
    if (language === 'en') {
      return defaultTranslations[key] || fallback || key;
    }
    // For other languages, check database translations, then fall back to English
    return translations?.[key] || defaultTranslations[key] || fallback || key;
  }, [language, translations]);

  const refetchTranslations = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['translations'] });
    refetch();
  }, [queryClient, refetch]);

  return (
    <TranslationContext.Provider value={{
      t,
      language,
      setLanguage,
      isLoading,
      availableLanguages: languages || [{ code: 'en', name: 'English', nativeName: 'English' }],
      refetchTranslations,
    }}>
      {children}
    </TranslationContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(TranslationContext);
  if (context === undefined) {
    // Graceful fallback so components don't crash during HMR or if rendered outside provider
    return {
      t: (key: string, fallback?: string) => defaultTranslations[key] || fallback || key,
      language: 'en',
      setLanguage: () => {},
      isLoading: false,
      availableLanguages: [{ code: 'en', name: 'English', nativeName: 'English' }],
      refetchTranslations: () => {},
    } as TranslationContextType;
  }
  return context;
}

// Export default translations for the sync function
export { defaultTranslations };
