// te-st-32 (Test Accounts & Personas, proposed shape): one entry per (tenant, role) pair.
// Task 3 adds accountFor, storageStatePath and Persona helpers on top of this list.
// No passwords here, ever — only the name of the environment variable that holds one.
import { consoleFor, type QcRunSettings } from '../config/qc-run-settings';

export type TestAccountTenant = 'platform' | 'primary' | 'isolationPartner';

export type Persona = {
  tenant: TestAccountTenant;
  role: 'admin';
};

export type CatalogueEntry = Persona & {
  purpose: 'primary';
  email: string;
  personaLine: string;
  passwordEnv: string;
  mfa: false;
};

export const catalogue: readonly CatalogueEntry[] = [
  {
    tenant: 'platform',
    role: 'admin',
    purpose: 'primary',
    email: 'identity-admin@innovitics.com',
    personaLine: 'Platform console admin',
    passwordEnv: 'QC_PWD_PLATFORM_ADMIN',
    mfa: false,
  },
  {
    tenant: 'primary',
    role: 'admin',
    purpose: 'primary',
    email: 'admin@tenant-a.dev-innovitics.com',
    personaLine: 'Tenant A (primary) console admin',
    passwordEnv: 'QC_PWD_TENANT_A_ADMIN',
    mfa: false,
  },
  {
    tenant: 'isolationPartner',
    role: 'admin',
    purpose: 'primary',
    email: 'admin@tenant-b.dev-innovitics.com',
    personaLine: 'Tenant B (isolation partner) console admin',
    passwordEnv: 'QC_PWD_TENANT_B_ADMIN',
    mfa: false,
  },
] as const;

// te-st-32 #32-10: a test asks for an account by persona; no spec holds a literal email.
export function accountFor(p: Persona): CatalogueEntry {
  const entry = catalogue.find((candidate) => candidate.tenant === p.tenant && candidate.role === p.role);
  if (!entry) {
    throw new Error(`No catalogue account for persona ${p.tenant}.${p.role}`);
  }
  return entry;
}

// te-st-11 #11-01: one storage-state file per (tenant, role), named from the console slug.
export function storageStatePath(settings: QcRunSettings, p: Persona): string {
  const { slug } = consoleFor(settings, p.tenant);
  return `.auth/${slug}.${p.role}.json`;
}
