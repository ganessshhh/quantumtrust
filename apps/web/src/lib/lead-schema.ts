import { z } from 'zod';

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const ALLOWED_FRAMEWORKS = [
  'NIST IR 8547',
  'EU NIS2 / DORA',
  'India RBI Q-SAFE / CERT-In',
  'Multiple',
] as const;

export const LeadRequestSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(3, 'Work email is required.')
      .max(254, 'Email is too long.')
      .email('Please enter a valid work email address.'),
    companyName: z
      .string()
      .trim()
      .min(1, 'Company name is required.')
      .max(120, 'Company name is too long.'),
    domain: z.string().trim().max(255, 'Domain is too long.').optional(),
    targetFramework: z.enum(ALLOWED_FRAMEWORKS),
    notes: z.string().trim().max(1000, 'Notes must be 1,000 characters or fewer.').optional(),
    scanId: z
      .string()
      .trim()
      .regex(UUID_V4_REGEX, 'Invalid scan ID format.')
      .optional(),
    // Hidden honeypot field — legitimate users leave this empty
    website: z.string().max(200).optional(),
  })
  .strict();

export type LeadRequestPayload = z.infer<typeof LeadRequestSchema>;
