// Realistic Mock Data for Indian Identity Document Screening
// Supports: Aadhaar, PAN, Passport, Driving License, Voter ID

export const INITIAL_MOCK_HISTORY = [
  {
    id: "doc-aadhaar-9021",
    document_type: "aadhaar",
    original_filename: "aadhaar_rahul_sharma.jpg",
    file_size: 1420580,
    created_at: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    verdict: "authentic",
    confidence_score: 0.982,
    forgery_score: 0.018,
    ocr_validation_score: 0.995,
    processing_time_ms: 742,
    applicant_name: "Rahul Sharma",
    id_number: "XXXX XXXX 8921",
    ocr_fields: {
      name: "Rahul Sharma",
      dob: "14/08/1992",
      gender: "Male",
      id_number: "4829 1049 8921",
      address: "H.No 42, Sector 14, Gurugram, Haryana - 122001",
      father_name: "Ramesh Sharma"
    },
    fraud_indicators: [
      { type: "photo_tampering", detected: false, score: 0.02, description: "Facial boundary and illumination continuous" },
      { type: "text_tampering", detected: false, score: 0.01, description: "Micro-font kerning and baseline consistent" },
      { type: "seal_forgery", detected: false, score: 0.01, description: "UIDAI emblem holographic pattern verified" },
      { type: "verhoeff_checksum", detected: false, score: 0.00, description: "Verhoeff mathematical checksum validated" }
    ],
    validation_errors: []
  },
  {
    id: "doc-pan-4418",
    document_type: "pan",
    original_filename: "pan_card_tampered_dob.png",
    file_size: 2180400,
    created_at: new Date(Date.now() - 1000 * 60 * 145).toISOString(),
    verdict: "fake",
    confidence_score: 0.941,
    forgery_score: 0.892,
    ocr_validation_score: 0.380,
    processing_time_ms: 815,
    applicant_name: "Vikramaditya V",
    id_number: "ABCDE1234F",
    ocr_fields: {
      name: "Vikramaditya Verma",
      father_name: "Omprakash Verma",
      dob: "22/05/1988",
      id_number: "ABCDE1234F"
    },
    fraud_indicators: [
      { type: "photo_tampering", detected: true, score: 0.91, description: "Dual compression artifacts & cut-edge discontinuity detected around photograph box" },
      { type: "text_tampering", detected: true, score: 0.86, description: "Font typeface mismatch on DOB field: Arial used instead of standard OCR-B" },
      { type: "seal_forgery", detected: false, score: 0.12, description: "Income Tax Department emblem geometry matches standard" },
      { type: "pan_checksum", detected: true, score: 0.95, description: "5th letter 'E' does not match 1st letter of surname 'V'" }
    ],
    validation_errors: [
      { field: "dob", error: "Splice boundary detected around birth year '1988'" },
      { field: "pan_structure", error: "5th character must match surname initial ('V'), found 'E'" }
    ]
  },
  {
    id: "doc-pass-7812",
    document_type: "passport",
    original_filename: "passport_priya_patel.jpg",
    file_size: 3450912,
    created_at: new Date(Date.now() - 1000 * 60 * 360).toISOString(),
    verdict: "authentic",
    confidence_score: 0.991,
    forgery_score: 0.009,
    ocr_validation_score: 1.000,
    processing_time_ms: 689,
    applicant_name: "Priya Patel",
    id_number: "Z9401823",
    ocr_fields: {
      name: "Priya Patel",
      nationality: "Indian",
      id_number: "Z9401823",
      dob: "03/11/1995",
      expiry: "02/11/2032",
      mrz_line1: "P<IND<<PATEL<<PRIYA<<<<<<<<<<<<<<<<<<<<<<<<<<",
      mrz_line2: "Z9401823<4IND9511035F3211025<<<<<<<<<<<<<<<6"
    },
    fraud_indicators: [
      { type: "photo_tampering", detected: false, score: 0.01, description: "Ghost image matching primary photo biometric points" },
      { type: "mrz_checksum", detected: false, score: 0.00, description: "ICAO 9303 dual-line checksum passes 100%" },
      { type: "uv_watermark", detected: false, score: 0.02, description: "Ashoka Pillar national crest geometry verified" }
    ],
    validation_errors: []
  },
  {
    id: "doc-dl-3190",
    document_type: "driving_license",
    original_filename: "dl_scan_karan_singh.png",
    file_size: 1820490,
    created_at: new Date(Date.now() - 1000 * 60 * 720).toISOString(),
    verdict: "suspicious",
    confidence_score: 0.724,
    forgery_score: 0.584,
    ocr_validation_score: 0.690,
    processing_time_ms: 910,
    applicant_name: "Karan Singh",
    id_number: "DL-04201800129",
    ocr_fields: {
      name: "Karan Singh",
      dob: "29/01/1997",
      id_number: "DL-04201800129",
      validity: "28/01/2038",
      vehicle_class: "MCWG, LMV",
      rto: "Janakpuri, Delhi"
    },
    fraud_indicators: [
      { type: "photo_tampering", detected: false, score: 0.15, description: "Photo boundary intact" },
      { type: "text_tampering", detected: true, score: 0.62, description: "Suspicious digital smoothing detected around expiration date string" },
      { type: "chip_emulator", detected: true, score: 0.55, description: "Micro-smart-chip contacts reflect synthetic illumination" }
    ],
    validation_errors: [
      { field: "validity", error: "Noise level discrepancy detected between issue date and validity field" }
    ]
  },
  {
    id: "doc-voter-6529",
    document_type: "voter_id",
    original_filename: "voter_ananya_das.jpg",
    file_size: 1650320,
    created_at: new Date(Date.now() - 1000 * 60 * 1440).toISOString(),
    verdict: "authentic",
    confidence_score: 0.967,
    forgery_score: 0.033,
    ocr_validation_score: 0.980,
    processing_time_ms: 650,
    applicant_name: "Ananya Das",
    id_number: "WB/04/023/892019",
    ocr_fields: {
      name: "Ananya Das",
      father_name: "Subhash Das",
      dob: "12/06/1994",
      id_number: "WB/04/023/892019",
      assembly_constituency: "Bhowanipore (159)"
    },
    fraud_indicators: [
      { type: "photo_tampering", detected: false, score: 0.03, description: "ECI hologram microtext verified" },
      { type: "epic_structure", detected: false, score: 0.01, description: "EPIC alphanumeric sequence format matches West Bengal RTO sequence" }
    ],
    validation_errors: []
  },
  {
    id: "doc-aadhaar-1102",
    document_type: "aadhaar",
    original_filename: "forged_aadhaar_card.png",
    file_size: 2901200,
    created_at: new Date(Date.now() - 1000 * 60 * 2800).toISOString(),
    verdict: "fake",
    confidence_score: 0.978,
    forgery_score: 0.942,
    ocr_validation_score: 0.220,
    processing_time_ms: 880,
    applicant_name: "Manish Chawla",
    id_number: "XXXX XXXX 0019",
    ocr_fields: {
      name: "Manish Chawla",
      dob: "31/02/1985",
      id_number: "9918 2038 0019",
      address: "Unknown sector, New Delhi"
    },
    fraud_indicators: [
      { type: "text_tampering", detected: true, score: 0.96, description: "Impossible calendar date '31/02/1985' (Feb 31st)" },
      { type: "verhoeff_checksum", detected: true, score: 0.99, description: "Verhoeff check digit invalid for 12-digit sequence" },
      { type: "photo_tampering", detected: true, score: 0.89, description: "Heavy resampling and anti-aliasing artifacts along silhouette" }
    ],
    validation_errors: [
      { field: "dob", error: "Invalid calendar date (February cannot have 31 days)" },
      { field: "id_number", error: "Aadhaar Verhoeff checksum calculation failed" }
    ]
  }
];

export const DOCUMENT_TYPES = [
  {
    id: "auto",
    name: "Auto-Detect",
    badge: "AI Powered",
    icon: "Sparkles",
    description: "MobileNetV3 classifier will automatically detect document type & orientation",
    fields: ["Auto-classified fields"]
  },
  {
    id: "aadhaar",
    name: "Aadhaar Card",
    badge: "UIDAI Standard",
    icon: "CreditCard",
    description: "Indian Unique Identification card with 12-digit number & Verhoeff check",
    fields: ["Name", "DOB", "Gender", "Aadhaar No.", "Address", "Ghost Photo"]
  },
  {
    id: "pan",
    name: "PAN Card",
    badge: "ITD Verified",
    icon: "FileCheck",
    description: "Permanent Account Number issued by Income Tax Department",
    fields: ["Name", "Father's Name", "DOB", "PAN (10-char)", "Emblem", "Signature"]
  },
  {
    id: "passport",
    name: "Passport",
    badge: "ICAO 9303",
    icon: "Compass",
    description: "Republic of India 36/60-page booklet with machine-readable zone",
    fields: ["Name", "Passport No.", "DOB", "Expiry", "MRZ Line 1 & 2", "Ghost Image"]
  },
  {
    id: "driving_license",
    name: "Driving License",
    badge: "MoRTH / SARATHI",
    icon: "Car",
    description: "State Transport Department smart card license with RTO code",
    fields: ["Name", "DOB", "DL No.", "Validity", "Vehicle Classes", "Chip Hash"]
  },
  {
    id: "voter_id",
    name: "Voter ID (EPIC)",
    badge: "ECI Standard",
    icon: "Vote",
    description: "Election Commission of India Photo Identity Card with EPIC code",
    fields: ["Name", "Relation Name", "DOB / Age", "Voter ID No.", "Constituency"]
  }
];
