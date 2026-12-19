import {
  BookingStatus,
  HostLedgerType,
  PaymentStatus,
  Prisma,
  Role,
  WalletTransactionType,
} from "@prisma/client";

export function calculateBookingCommission(
  finalTotalAmount: number,
  commissionRatePercent: number,
) {
  const platformFeeAmount = Math.round(
    (finalTotalAmount * commissionRatePercent) / 100,
  );
  const hostNetAmount = finalTotalAmount - platformFeeAmount;
  return { platformFeeAmount, hostNetAmount };
}

export interface SettleBookingInput {
  id: string;
  referenceCode: string;
  commissionRatePercent: number;
  settledToHostAt: Date | null;
  establishment: {
    hostId: string;
    name: string;
  };
}

export async function settleBookingToHostTx(
  tx: Prisma.TransactionClient,
  booking: SettleBookingInput,
  options: {
    finalTotalAmount: number;
    collectedByPlatform: number;
    descriptionSuffix?: string;
    now?: Date;
  },
) {
  // Idempotent guard: never double-settle a booking
  if (booking.settledToHostAt) {
    return {
      alreadySettled: true,
      platformFeeAmount: 0,
      hostNetAmount: 0,
      ledgerDelta: 0,
    };
  }

  const now = options.now ?? new Date();
  const { platformFeeAmount, hostNetAmount } = calculateBookingCommission(
    options.finalTotalAmount,
    booking.commissionRatePercent,
  );
  const ledgerDelta = options.collectedByPlatform - platformFeeAmount;

  const updatedHost = await tx.user.update({
    where: { id: booking.establishment.hostId },
    data: {
      hostBalance: { increment: ledgerDelta },
    },
    select: { hostBalance: true },
  });

  const suffix = options.descriptionSuffix ? ` · ${options.descriptionSuffix}` : "";
  await tx.hostLedgerEntry.create({
    data: {
      hostId: booking.establishment.hostId,
      bookingId: booking.id,
      type: HostLedgerType.BOOKING_SETTLEMENT,
      amount: ledgerDelta,
      balanceAfter: updatedHost.hostBalance,
      description: `Booking ${booking.referenceCode} at ${booking.establishment.name} (${booking.commissionRatePercent}% fee: ₱${platformFeeAmount})${suffix}`,
      referenceCode: booking.referenceCode,
    },
  });

  await tx.booking.update({
    where: { id: booking.id },
    data: {
      platformFeeAmount,
      hostNetAmount,
      settledToHostAt: now,
    },
  });

  return {
    alreadySettled: false,
    platformFeeAmount,
    hostNetAmount,
    ledgerDelta,
    hostBalanceAfter: updatedHost.hostBalance,
  };
}

export interface RefundBookingInput {
  id: string;
  userId: string;
  referenceCode: string;
  status: BookingStatus;
  establishment: { name: string };
  payment: { status: PaymentStatus; amount: number } | null;
}

export async function refundBookingToDriverWalletTx(
  tx: Prisma.TransactionClient,
  booking: RefundBookingInput,
  options: {
    reason: string;
    cancelledByRole: Role;
  },
) {
  let refundedAmount = 0;

  if (booking.payment?.status === PaymentStatus.PAID && booking.payment.amount > 0) {
    refundedAmount = booking.payment.amount;
    const updatedDriver = await tx.user.update({
      where: { id: booking.userId },
      data: {
        walletBalance: { increment: refundedAmount },
      },
      select: { walletBalance: true },
    });

    await tx.walletTransaction.create({
      data: {
        userId: booking.userId,
        type: WalletTransactionType.REFUND,
        amount: refundedAmount,
        balanceAfter: updatedDriver.walletBalance,
        description: `Refund for ${booking.referenceCode} at ${booking.establishment.name}`,
        referenceCode: booking.referenceCode,
      },
    });
  }

  const updatedBooking = await tx.booking.update({
    where: { id: booking.id },
    data: {
      status: BookingStatus.CANCELLED,
      holdExpiresAt: null,
      cancelledByRole: options.cancelledByRole,
      disputeNote: options.reason,
    },
  });

  return { updatedBooking, refundedAmount };
}
