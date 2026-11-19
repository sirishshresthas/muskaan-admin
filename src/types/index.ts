export type SubscriptionStatus = 'trial' | 'active' | 'suspended'

export interface Practice {
  id: string
  name: string
  slug?: string
  emailDomain?: string
  city?: string
  country?: string
  phone?: string
  email?: string
  // Branding fields (read by the clinic app at login time)
  logoUrl?: string | null
  brandColor?: string | null
  welcomeMessage?: string | null
  subscription: SubscriptionStatus
  trialEndsAt?: string
  createdBy: string
  createdAt: string
  updatedAt: string
}

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'doctor'
  | 'dentist'
  | 'staff'
  | 'dental_assistant'
  | 'receptionist'

export type UserStatus = 'pending' | 'active' | 'deactivated'

export interface AppUser {
  uid: string
  email: string
  displayName: string
  phone?: string
  role: UserRole
  status: UserStatus
  practiceId: string
  nmcNumber?: string
  specialization?: string
  loginDisabled?: boolean
  createdAt: string
  updatedAt: string
  lastLoginAt?: string
}

export interface Patient {
  id: string
  practiceId: string
  firstName: string
  lastName: string
  status: 'active' | 'inactive' | 'archived'
  createdAt: string
}

export interface Appointment {
  id: string
  practiceId: string
  patientId: string
  patientName: string
  providerId: string
  providerName: string
  type: string
  status: string
  date: string
  createdAt: string
}

export interface AuditLog {
  id: string
  practiceId: string
  actorUid: string
  actorName: string
  actorRole: string
  action: string
  resourceType: string
  resourceId?: string
  resourceLabel?: string
  metadata?: Record<string, any>
  timestamp: string
}

export type AiUsageType = 'text' | 'vision' | 'audio'

export type AiFeature =
  | 'chart_note'
  | 'xray_analysis'
  | 'transcription'
  | 'treatment_plan'
  | 'ai_chat'

export interface AiUsage {
  id: string
  practiceId: string
  uid: string
  type: AiUsageType
  model: string
  inputTokens?: number
  outputTokens?: number
  audioDurationSeconds?: number
  estimatedCostUSD: number
  feature: string
  createdAt: string
}
