import {
  AccountStatus,
  EstablishmentApprovalStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

export const PUBLIC_ESTABLISHMENT_WHERE: Prisma.EstablishmentWhereInput = {
  approvalStatus: EstablishmentApprovalStatus.APPROVED,
  isActive: true,
  deletedAt: null,
  host: {
    accountStatus: AccountStatus.ACTIVE,
  },
};

export function isEstablishmentPubliclyBookable(lot: {
  approvalStatus: EstablishmentApprovalStatus;
  isActive: boolean;
  deletedAt: Date | null;
  host?: { accountStatus: AccountStatus } | null;
}): boolean {
  return (
    lot.approvalStatus === EstablishmentApprovalStatus.APPROVED &&
    lot.isActive &&
    lot.deletedAt === null &&
    (!lot.host || lot.host.accountStatus === AccountStatus.ACTIVE)
  );
}

export async function getPlatformConfig(db: DbClient = prisma) {
  return db.platformConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      commissionRatePercent: 10,
    },
  });
}
