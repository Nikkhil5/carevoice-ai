export type ConversationState =
  | 'IDLE'
  | 'LISTENING'
  | 'PROCESSING'
  | 'SPEAKING'
  | 'ERROR';

export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

export type HealthcareService =
  | 'General Consultation'
  | 'Dental Checkup'
  | 'Eye Checkup'
  | null;

export interface BookingSummary {
  service: HealthcareService;
  patientName: string | null;
  preferredDate: string | null;
  preferredTime: string | null;
  confirmationStatus: 'Pending' | 'In Progress' | 'Test Booking Prepared';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  mcpLatencyMs?: number;
}

export interface LatencyMetrics {
  sttMs: number | null;
  backendRequestMs: number | null;
  mcpLatencyMs: number | null;
  ttsStartupMs: number | null;
  endToEndMs: number | null;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  database: 'ok' | 'error';
  agentplace_mcp: 'ok' | 'unavailable' | 'timeout';
  mcp_latency_ms: number | null;
}

export interface CreateSessionResponse {
  session_id: string;
  status: 'active' | 'expired' | 'failed';
  created_at: string;
}

export type TtsSpeaker = 'aparna_hi_customer' | 'sanchita_en_insurance';

export interface SendMessageResponse {
  session_id: string;
  reply: string;
  spoken_reply?: string;
  mcp_latency_ms: number;
  total_latency_ms: number;
  timestamp: string;
}

export interface AgentInfoResponse {
  agent_id: string;
  info: Record<string, unknown>;
}

export interface DemoBookingRecord {
  id: number;
  session_id: string;
  department: string;
  patient_name: string;
  slot_date: string;
  slot_time: string;
  status: string;
  created_at: string;
}

export interface DemoBookingsResponse {
  simulated_demo: boolean;
  disclosure: string;
  bookings: DemoBookingRecord[];
}
