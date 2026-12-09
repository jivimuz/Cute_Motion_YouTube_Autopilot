export type ContentType = "landscape" | "short";

export interface ChannelProfile {
  channel_id: string;
  channel_name: string;
  niche: string;
  target_audience: string | null;
  language: string;
  country: string | null;
  timezone: string;
  brand_identity: string | null;
  visual_identity: string | null;
  storytelling_style: string | null;
  animation_style: string | null;
  voice_identity: string | null;
  is_made_for_kids: 0 | 1;
}

export interface CharacterRecord {
  character_id: string;
  channel_id: string;
  character_name: string;
  character_reference: string | null; // JSON
  color_palette: string | null; // JSON
  personality: string | null;
  voice_profile: string | null; // JSON
  habits: string | null;
}

export type ProductionStatus =
  | "draft"
  | "scripted"
  | "rendered"
  | "voiced"
  | "edited"
  | "ready"
  | "uploaded"
  | "failed";

export type ComplianceStatus = "pending" | "pass" | "needs_revision" | "blocked";

export interface ContentRecord {
  content_id: string;
  channel_id: string;
  title: string | null;
  topic: string | null;
  content_type: ContentType;
  script: string | null; // JSON
  duration_seconds: number | null;
  character_ids: string | null; // JSON array
  production_status: ProductionStatus;
  compliance_status: ComplianceStatus;
  compliance_notes: string | null;
  youtube_video_id: string | null;
  youtube_url: string | null;
}

export type PublicationStatus = "scheduled" | "published" | "failed" | "cancelled";

export interface ScheduleRecord {
  schedule_id: string;
  content_id: string;
  content_type: ContentType;
  scheduled_date: string; // YYYY-MM-DD
  scheduled_time: string; // HH:MM
  timezone: string;
  publication_status: PublicationStatus;
}
