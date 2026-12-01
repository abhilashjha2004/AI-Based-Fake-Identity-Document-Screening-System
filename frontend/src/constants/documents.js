// Supported Indian Identity Document Standards
// Strictly aligned with backend/app/models/document.py, backend/app/api/routes/documents.py,
// ml/models/ocr_pipeline/extractor.py, and ml/models/ocr_pipeline/validator.py.

export const ACCEPTED_UPLOAD_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'application/pdf',
];

export const ACCEPTED_UPLOAD_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.pdf'];

// Matches backend/app/core/config.py (MAX_FILE_SIZE_MB = 10)
export const MAX_UPLOAD_SIZE_MB = 10;
export const MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024;

export const DOCUMENT_STANDARDS = [
  {
    id: 'aadhaar',
    name: 'Aadhaar Card',
    shortName: 'Aadhaar',
    issuingAuthority: 'Unique Identification Authority of India (UIDAI)',
    description:
      '12-digit unique biometric identity credential issued to residents of India.',
    expectedFormat: '12 numeric digits grouped as XXXX XXXX XXXX',
    regexPattern: '^\\d{4}\\s\\d{4}\\s\\d{4}$',
    acceptedFileTypes: ['JPEG', 'PNG', 'PDF'],
    requiresBackSide: false,
    backSideNote: 'Single document upload supported by the current backend API.',
    ocrFields: [
      { key: 'name', label: 'Full Name' },
      { key: 'dob', label: 'Date of Birth (DD/MM/YYYY)' },
      { key: 'gender', label: 'Gender' },
      { key: 'aadhaar_number', label: 'Aadhaar Number (12 digits)' },
      { key: 'address', label: 'Residential Address' },
    ],
    checks: [
      {
        id: 'ocr_extraction',
        name: 'OCR Text Extraction',
        description: 'Extracts text fields from the uploaded document using EasyOCR (en/hi).',
        status: 'planned',
        detail: 'Defined in ml/models/ocr_pipeline/extractor.py; ML inference integration pending.',
      },
      {
        id: 'format_validation',
        name: 'Format & Pattern Validation',
        description: 'Checks 12-digit Aadhaar spacing and DD/MM/YYYY date pattern.',
        status: 'supported_rule',
        detail: 'Regex patterns defined in ml/models/ocr_pipeline/validator.py.',
      },
      {
        id: 'checksum',
        name: 'Verhoeff Checksum Validation',
        description: 'Validates the 12-digit Aadhaar check digit using the Verhoeff algorithm.',
        status: 'planned',
        detail: 'Method stub defined in validator.py (validate_aadhaar).',
      },
      {
        id: 'tampering_analysis',
        name: 'Forgery & Tampering Analysis',
        description: 'CNN/ViT visual inspection for photo substitution, text tampering, and stamp anomalies.',
        status: 'planned',
        detail: 'Architecture scaffolded in ml/models/forgery_detector/model.py.',
      },
    ],
  },
  {
    id: 'pan',
    name: 'PAN Card',
    shortName: 'PAN',
    issuingAuthority: 'Income Tax Department, Government of India',
    description:
      '10-character alphanumeric Permanent Account Number issued for tax and financial KYC.',
    expectedFormat: '10-character alphanumeric code: AAAAA9999A',
    regexPattern: '^[A-Z]{5}[0-9]{4}[A-Z]{1}$',
    acceptedFileTypes: ['JPEG', 'PNG', 'PDF'],
    requiresBackSide: false,
    backSideNote: 'Single front-side document image or PDF.',
    ocrFields: [
      { key: 'name', label: 'Cardholder Name' },
      { key: 'father_name', label: "Father's Name" },
      { key: 'dob', label: 'Date of Birth (DD/MM/YYYY)' },
      { key: 'pan_number', label: 'PAN Number (10 chars)' },
    ],
    checks: [
      {
        id: 'ocr_extraction',
        name: 'OCR Text Extraction',
        description: 'Extracts holder name, father name, DOB, and PAN identifier.',
        status: 'planned',
        detail: 'Defined in ml/models/ocr_pipeline/extractor.py; ML inference integration pending.',
      },
      {
        id: 'format_validation',
        name: 'PAN Regex Format Validation',
        description: 'Validates 10-character structure ^[A-Z]{5}[0-9]{4}[A-Z]{1}$ and DOB format.',
        status: 'supported_rule',
        detail: 'Implemented in validator.py (validate_pan).',
      },
      {
        id: 'tampering_analysis',
        name: 'Forgery & Tampering Analysis',
        description: 'Checks for digital text alteration, font inconsistency, or photo manipulation.',
        status: 'planned',
        detail: 'Architecture scaffolded in ml/models/forgery_detector/model.py.',
      },
    ],
  },
  {
    id: 'passport',
    name: 'Indian Passport',
    shortName: 'Passport',
    issuingAuthority: 'Ministry of External Affairs (MEA)',
    description:
      'Official travel document containing biometric page details and Machine Readable Zone (MRZ).',
    expectedFormat: '1 uppercase letter followed by 7 digits (e.g., A1234567)',
    regexPattern: '^[A-Z]{1}[0-9]{7}$',
    acceptedFileTypes: ['JPEG', 'PNG', 'PDF'],
    requiresBackSide: false,
    backSideNote: 'Single identity bio-page upload supported.',
    ocrFields: [
      { key: 'surname', label: 'Surname' },
      { key: 'given_names', label: 'Given Names' },
      { key: 'passport_number', label: 'Passport Number' },
      { key: 'nationality', label: 'Nationality' },
      { key: 'dob', label: 'Date of Birth' },
      { key: 'expiry_date', label: 'Date of Expiry' },
      { key: 'mrz', label: 'Machine Readable Zone (MRZ)' },
    ],
    checks: [
      {
        id: 'ocr_extraction',
        name: 'OCR & MRZ Extraction',
        description: 'Extracts bio-page fields and MRZ text strings.',
        status: 'planned',
        detail: 'Defined in ml/models/ocr_pipeline/extractor.py.',
      },
      {
        id: 'format_validation',
        name: 'Passport Number & Date Format',
        description: 'Checks passport number pattern ^[A-Z]{1}[0-9]{7}$ and date formatting.',
        status: 'supported_rule',
        detail: 'Regex patterns defined in ml/models/ocr_pipeline/validator.py.',
      },
      {
        id: 'tampering_analysis',
        name: 'Forgery & Tampering Analysis',
        description: 'Inspects photo zone and printed text regions for manipulation.',
        status: 'planned',
        detail: 'Architecture scaffolded in ml/models/forgery_detector/model.py.',
      },
    ],
  },
  {
    id: 'driving_license',
    name: 'Driving License',
    shortName: 'Driving License',
    issuingAuthority: 'Ministry of Road Transport & Highways / State RTOs',
    description:
      'State-issued motor vehicle authorization credential with license number and validity.',
    expectedFormat: 'State + RTO code + issue year + 7 digits (e.g., DL01 20190012345)',
    regexPattern: '^[A-Z]{2}[0-9]{2}\\s[0-9]{4}[0-9]{7}$',
    acceptedFileTypes: ['JPEG', 'PNG', 'PDF'],
    requiresBackSide: false,
    backSideNote: 'Single upload supported by the current backend API.',
    ocrFields: [
      { key: 'name', label: 'Holder Name' },
      { key: 'dob', label: 'Date of Birth' },
      { key: 'dl_number', label: 'Driving License Number' },
      { key: 'validity', label: 'Validity / Expiry Date' },
      { key: 'vehicle_class', label: 'Vehicle Class' },
    ],
    checks: [
      {
        id: 'ocr_extraction',
        name: 'OCR Text Extraction',
        description: 'Extracts license number, validity dates, vehicle class, and holder details.',
        status: 'planned',
        detail: 'Defined in ml/models/ocr_pipeline/extractor.py.',
      },
      {
        id: 'format_validation',
        name: 'DL Format Validation',
        description: 'Validates state RTO prefix and numeric identifier structure.',
        status: 'supported_rule',
        detail: 'Regex pattern defined in ml/models/ocr_pipeline/validator.py.',
      },
      {
        id: 'tampering_analysis',
        name: 'Forgery & Tampering Analysis',
        description: 'Visual screening for altered validity dates or substituted portrait.',
        status: 'planned',
        detail: 'Architecture scaffolded in ml/models/forgery_detector/model.py.',
      },
    ],
  },
  {
    id: 'voter_id',
    name: 'Voter ID (EPIC)',
    shortName: 'Voter ID',
    issuingAuthority: 'Election Commission of India (ECI)',
    description:
      'Electors Photo Identity Card (EPIC) issued to eligible citizens of India.',
    expectedFormat: '3 uppercase letters followed by 7 digits (e.g., ABC1234567)',
    regexPattern: '^[A-Z]{3}[0-9]{7}$',
    acceptedFileTypes: ['JPEG', 'PNG', 'PDF'],
    requiresBackSide: false,
    backSideNote: 'Single upload supported by the current backend API.',
    ocrFields: [
      { key: 'name', label: 'Elector Name' },
      { key: 'relation_name', label: "Father's / Spouse's Name" },
      { key: 'dob', label: 'Date of Birth' },
      { key: 'voter_id_number', label: 'EPIC Number' },
      { key: 'assembly_constituency', label: 'Assembly Constituency' },
    ],
    checks: [
      {
        id: 'ocr_extraction',
        name: 'OCR Text Extraction',
        description: 'Extracts elector details, EPIC number, and constituency.',
        status: 'planned',
        detail: 'Defined in ml/models/ocr_pipeline/extractor.py.',
      },
      {
        id: 'format_validation',
        name: 'EPIC Format Validation',
        description: 'Validates standard 10-character alphanumeric EPIC format ^[A-Z]{3}[0-9]{7}$.',
        status: 'supported_rule',
        detail: 'Regex pattern defined in ml/models/ocr_pipeline/validator.py.',
      },
      {
        id: 'tampering_analysis',
        name: 'Forgery & Tampering Analysis',
        description: 'Visual screening for tampered text, seal anomalies, or photo splicing.',
        status: 'planned',
        detail: 'Architecture scaffolded in ml/models/forgery_detector/model.py.',
      },
    ],
  },
];

export const DOCUMENT_STANDARD_MAP = Object.fromEntries(
  DOCUMENT_STANDARDS.map((doc) => [doc.id, doc])
);

export function getDocumentDisplayName(typeId) {
  if (!typeId || typeId === 'unknown') return 'Pending Classification';
  if (typeId === 'auto') return 'Auto-Detect';
  return DOCUMENT_STANDARD_MAP[typeId]?.name || typeId.replace(/_/g, ' ');
}
