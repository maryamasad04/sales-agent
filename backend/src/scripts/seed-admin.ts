import 'dotenv/config';
import { AdminRole, AdminStatus } from '@prisma/client';
import { PrismaAuthRepository } from '../modules/auth/auth.repository';
import { hashPassword } from '../modules/auth/password.util';
import { prisma } from '../config/prisma';

async function seedAdmin() {
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@salesagent.com').toLowerCase().trim();
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!password) {
    console.error('[SEED_ERROR] SEED_ADMIN_PASSWORD environment variable is required to securely provision an administrator.');
    console.error('Usage: SEED_ADMIN_PASSWORD="<your-secure-password>" npm run seed:admin');
    process.exit(1);
  }

  const firstName = process.env.SEED_ADMIN_FIRST_NAME || 'Local';
  const lastName = process.env.SEED_ADMIN_LAST_NAME || 'Admin';
  const role = (process.env.SEED_ADMIN_ROLE as AdminRole) || AdminRole.ADMIN;

  console.log(`[SEED] Checking for existing administrator: ${email}...`);

  const authRepo = new PrismaAuthRepository();

  try {
    const existing = await authRepo.findAdminByEmail(email);
    if (existing) {
      console.log(`[SEED] Administrator '${email}' already exists (ID: ${existing.id}, Role: ${existing.role}, Status: ${existing.status}). No changes made.`);
      return;
    }

    const passwordHash = hashPassword(password);
    const newAdmin = await authRepo.createAdmin({
      email,
      passwordHash,
      firstName,
      lastName,
      role,
    });

    console.log(`[SEED] Successfully created administrator: ${newAdmin.email} (ID: ${newAdmin.id}, Role: ${newAdmin.role}, Status: ${newAdmin.status})`);
  } catch (error: any) {
    console.error(`[SEED_ERROR] Failed to seed administrator:`, error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedAdmin();
