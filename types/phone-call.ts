export type PhoneCallDirection = "inbound" | "outbound";

export type PhoneCallProvider =
  | "android_test"
  | "asterisk"
  | "twilio"
  | "sip"
  | "manual"
  | "unknown";

export type RestaurantPhoneChannelStatus =
  | "test"
  | "active"
  | "paused"
  | "disabled";

export type RestaurantPhoneChannel = {
  id: string;
  restaurant_id: string;
  provider: PhoneCallProvider;
  label: string;
  external_number: string | null;
  external_channel_id: string | null;
  device_id: string | null;
  webhook_secret_sha256?: string | null;
  status: RestaurantPhoneChannelStatus;
  consent_required: boolean;
  recording_enabled: boolean;
  transcription_enabled: boolean;
  fallback_phone_number: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type PhoneCallRecordingStatus =
  | "pending"
  | "recording"
  | "completed"
  | "failed"
  | "deleted";

export type PhoneCallTranscriptionStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed";

export type PhoneCallIntent =
  | "unknown"
  | "reservation_create"
  | "reservation_update"
  | "reservation_cancel"
  | "event_quote"
  | "customer_info"
  | "complaint"
  | "missed_call"
  | "other";

export type PhoneCallReviewStatus =
  | "to_review"
  | "linked"
  | "resolved"
  | "ignored";

export type PhoneCallExtractedData = {
  customer_name?: string | null;
  phone_number?: string | null;
  date_raw?: string | null;
  date_iso?: string | null;
  time_raw?: string | null;
  time_hhmm?: string | null;
  pax?: number | null;
  area?: string | null;
  notes?: string | null;
  event_request?: boolean | null;
  modification_request?: boolean | null;
  cancellation_request?: boolean | null;
  urgency_signals?: string[] | null;
  angry_customer?: boolean | null;
  raw_entities?: Record<string, unknown> | null;
};

export type PhoneCallAudit = {
  id: string;
  restaurant_id: string;
  direction: PhoneCallDirection;
  provider: PhoneCallProvider;
  provider_call_id: string | null;
  from_number: string | null;
  from_number_normalized: string | null;
  to_number: string | null;
  caller_name: string | null;
  started_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
  recording_storage_path: string | null;
  recording_external_url?: string | null;
  recording_status: PhoneCallRecordingStatus;
  consent_notice_played: boolean;
  consent_notice_text: string | null;
  transcription_status: PhoneCallTranscriptionStatus;
  transcript_text: string | null;
  transcript_language: string | null;
  transcript_summary: string | null;
  detected_intent: PhoneCallIntent;
  extracted_data: PhoneCallExtractedData;
  confidence_score: number | null;
  customer_id: string | null;
  reservation_id: string | null;
  event_inquiry_id: string | null;
  review_status: PhoneCallReviewStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PhoneCallAuditEvent = {
  id: string;
  restaurant_id: string;
  phone_call_audit_id: string;
  event_type: string;
  payload: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
};

export type PhoneCallListFilters = {
  restaurant_id: string;
  dateFrom?: string;
  dateTo?: string;
  reviewStatus?: PhoneCallReviewStatus;
  detectedIntent?: PhoneCallIntent;
  searchQuery?: string;
};

export type PhoneCallAdminContext = {
  restaurantId: string;
  userId: string;
  role: string;
};
