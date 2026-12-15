import {
  BookingStatus,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
  PrismaClient,
  Role,
  VehicleType,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const ESTABLISHMENTS = [
  {
    slug: "greenhills-promenade-partner-lot",
    name: "Greenhills Promenade Partner Lot",
    area: "Greenhills",
    address: "Missouri St. cor. Annapolis St., Greenhills, San Juan City",
    lat: 14.602,
    lng: 121.0493,
    hourlyRate: 60,
    motorcycleRate: 30,
    totalSlots: 42,
    openTime: "06:00",
    closeTime: "23:00",
    isCovered: true,
    supportsMotorcycle: true,
    hasCctv: true,
    hasPwdAccess: true,
    isActive: true,
    description:
      "Multi-level covered parking partner near Promenade and Greenhills Shopping Center. Wide bays with direct elevator access to the main concourse.",
    instructions:
      "Enter via Missouri St. ramp. Show your SanPark QR code to the lane attendant at Gate B1.",
    imageUrl: "/lots/greenhills.svg",
  },
  {
    slug: "santolan-town-plaza-parking",
    name: "Santolan Town Plaza Parking",
    area: "Santolan",
    address: "276 Col. Bonny Serrano Ave., San Juan City",
    lat: 14.6075,
    lng: 121.0445,
    hourlyRate: 50,
    motorcycleRate: 25,
    totalSlots: 35,
    openTime: "07:00",
    closeTime: "22:00",
    isCovered: true,
    supportsMotorcycle: true,
    hasCctv: true,
    hasPwdAccess: true,
    isActive: true,
    description:
      "Well-lit covered parking inside the Santolan Town Plaza commercial block. Ideal for errands, dining, and nearby clinic visits.",
    instructions:
      "Use the main driveway off Bonny Serrano Ave. Reserved SanPark slots are marked in Bay 2 near the north entrance.",
    imageUrl: "/lots/santolan.svg",
  },
  {
    slug: "filoil-arena-grounds-parking",
    name: "FilOil Arena Grounds Parking",
    area: "Pinaglabanan",
    address: "Col. Bonny Serrano Ave. cor. P. Guevarra St., San Juan City",
    lat: 14.6042,
    lng: 121.0358,
    hourlyRate: 45,
    motorcycleRate: 20,
    totalSlots: 50,
    openTime: "06:00",
    closeTime: "22:00",
    isCovered: false,
    supportsMotorcycle: true,
    hasCctv: true,
    hasPwdAccess: false,
    isActive: true,
    description:
      "Spacious open-air partner lot beside FilOil EcoOil Centre and Pinaglabanan Shrine. Easy entry and exit with wide turning space for SUVs.",
    instructions:
      "Enter from P. Guevarra St. side gate. Present your booking reference or QR code to the booth attendant.",
    imageUrl: "/lots/filoil.svg",
  },
  {
    slug: "wilson-street-covered-parking",
    name: "Wilson Street Covered Parking",
    area: "Wilson",
    address: "185 Wilson St., Brgy. Greenhills, San Juan City",
    lat: 14.5994,
    lng: 121.0405,
    hourlyRate: 55,
    motorcycleRate: 25,
    totalSlots: 24,
    openTime: "07:00",
    closeTime: "23:30",
    isCovered: true,
    supportsMotorcycle: true,
    hasCctv: true,
    hasPwdAccess: true,
    isActive: true,
    description:
      "Quiet shaded parking facility along Wilson Street's restaurant and office row. Ground-floor PWD slots available.",
    instructions:
      "Pull into the covered driveway beside the bank branch. Guard will scan your SanPark QR pass on entry.",
    imageUrl: "/lots/wilson.svg",
  },
  {
    slug: "agora-commercial-complex-lot",
    name: "Agora Commercial Complex Lot",
    area: "Agora",
    address: "N. Domingo St. cor. F. Blumentritt St., San Juan City",
    lat: 14.6033,
    lng: 121.0289,
    hourlyRate: 40,
    motorcycleRate: 20,
    totalSlots: 30,
    openTime: "05:30",
    closeTime: "21:30",
    isCovered: false,
    supportsMotorcycle: true,
    hasCctv: true,
    hasPwdAccess: true,
    isActive: true,
    description:
      "Convenient central San Juan lot near Agora Public Market and San Juan City Hall. Flat paved bays with dedicated attendant oversight.",
    instructions:
      "Enter via F. Blumentritt St. access lane and proceed to the SanPark-marked stalls on the left.",
    imageUrl: "/lots/agora.svg",
  },
  {
    slug: "j-ruiz-station-park-and-ride",
    name: "J. Ruiz Station Park & Ride",
    area: "N. Domingo",
    address: "Aurora Blvd. near J. Ruiz LRT-2 Station, San Juan City",
    lat: 14.6105,
    lng: 121.026,
    hourlyRate: 35,
    motorcycleRate: 15,
    totalSlots: 28,
    openTime: "05:00",
    closeTime: "22:30",
    isCovered: true,
    supportsMotorcycle: true,
    hasCctv: true,
    hasPwdAccess: false,
    isActive: true,
    description:
      "Budget-friendly covered park-and-ride lot a 2-minute walk from LRT-2 J. Ruiz Station. Great for daily commuters heading toward Cubao or Manila.",
    instructions:
      "Turn right at the Aurora Blvd. service lane before the station stairs. Scan pass at the security kiosk.",
    imageUrl: "/lots/jruiz.svg",
  },
];

async function main() {
  console.log("Seeding SanPark database...");

  for (const lot of ESTABLISHMENTS) {
    await prisma.establishment.upsert({
      where: { slug: lot.slug },
      update: lot,
      create: lot,
    });
  }

  const driverPasswordHash = await bcrypt.hash("Driver123!", 10);
  const adminPasswordHash = await bcrypt.hash("Admin123!", 10);

  const driver = await prisma.user.upsert({
    where: { email: "driver@sanpark.ph" },
    update: {
      name: "Marco Santos",
      phone: "0917 555 0142",
      passwordHash: driverPasswordHash,
      role: Role.DRIVER,
      defaultPlateNumber: "NAA 4821",
    },
    create: {
      name: "Marco Santos",
      email: "driver@sanpark.ph",
      phone: "0917 555 0142",
      passwordHash: driverPasswordHash,
      role: Role.DRIVER,
      defaultPlateNumber: "NAA 4821",
    },
  });

  await prisma.user.upsert({
    where: { email: "admin@sanpark.ph" },
    update: {
      name: "Elena Reyes",
      phone: "0917 555 0199",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      defaultPlateNumber: null,
    },
    create: {
      name: "Elena Reyes",
      email: "admin@sanpark.ph",
      phone: "0917 555 0199",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  const santolanLot = await prisma.establishment.findUnique({
    where: { slug: "santolan-town-plaza-parking" },
  });

  if (santolanLot) {
    const startTime = new Date();
    startTime.setHours(startTime.getHours() + 2, 0, 0, 0);
    const endTime = new Date(startTime.getTime() + 2 * 60 * 60 * 1000);

    const booking = await prisma.booking.upsert({
      where: { referenceCode: "SP-2041" },
      update: {
        userId: driver.id,
        establishmentId: santolanLot.id,
        plateNumber: "NAA 4821",
        vehicleType: VehicleType.CAR,
        startTime,
        endTime,
        hours: 2,
        hourlyRateApplied: santolanLot.hourlyRate,
        totalAmount: santolanLot.hourlyRate * 2,
        status: BookingStatus.CONFIRMED,
      },
      create: {
        referenceCode: "SP-2041",
        userId: driver.id,
        establishmentId: santolanLot.id,
        plateNumber: "NAA 4821",
        vehicleType: VehicleType.CAR,
        startTime,
        endTime,
        hours: 2,
        hourlyRateApplied: santolanLot.hourlyRate,
        totalAmount: santolanLot.hourlyRate * 2,
        status: BookingStatus.CONFIRMED,
      },
    });

    await prisma.payment.upsert({
      where: { bookingId: booking.id },
      update: {
        provider: PaymentProvider.TEST_SIMULATOR,
        providerSessionId: "sim_seed_2041",
        method: PaymentMethod.GCASH,
        amount: booking.totalAmount,
        status: PaymentStatus.PAID,
        paidAt: new Date(),
      },
      create: {
        bookingId: booking.id,
        provider: PaymentProvider.TEST_SIMULATOR,
        providerSessionId: "sim_seed_2041",
        method: PaymentMethod.GCASH,
        amount: booking.totalAmount,
        status: PaymentStatus.PAID,
        paidAt: new Date(),
      },
    });
  }

  console.log("SanPark seed complete.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
