// te-st-32 (Test Accounts & Personas, proposed shape): one entry per (tenant, role) pair.
// Task 3 adds accountFor, storageStatePath and Persona helpers on top of this list.
// No passwords here, ever — only the name of the environment variable that holds one.
export type TestAccountTenant = 'platform' | 'primary' | 'isolationPartner';

// Task 3's interface: CatalogueEntry = Persona & {purpose, email, personaLine, passwordEnv, mfa}.
// Named here already so Task 3 doesn't need to rename across files.
export type CatalogueEntry = {
  tenant: TestAccountTenant;
  role: 'admin';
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
