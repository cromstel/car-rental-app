import { prisma } from '../src/lib/db/prisma';

async function updateBranchIds() {
  console.log('Updating branch IDs to clean slug/numeric IDs...');

  const branches = await prisma.branch.findMany();

  const branchMap: Record<string, string> = {
    'Accra – Kotoka International Airport': 'branch-accra-kia',
    'Accra – City Centre': 'branch-accra-city',
    Kumasi: 'branch-kumasi',
    'Tema Harbour Branch': 'branch-tema',
    'Tamale Central': 'branch-tamale',
  };

  for (const branch of branches) {
    const newId =
      branchMap[branch.name] || `branch-${branch.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
    if (branch.id === newId) {
      console.log(`Branch "${branch.name}" already has ID "${newId}". Skipping.`);
      continue;
    }

    console.log(`Migrating branch "${branch.name}" from ID "${branch.id}" to "${newId}"...`);

    // Check if target ID already exists
    let targetBranch = await prisma.branch.findUnique({ where: { id: newId } });

    if (targetBranch) {
      if (targetBranch.id === branch.id) continue;
      // If target exists with different ID, delete or merge
      await prisma.vehicle.updateMany({
        where: { branchId: targetBranch.id },
        data: { branchId: branch.id },
      });
      await prisma.branch.delete({ where: { id: newId } });
    }

    // Create the new branch with a temporary unique name first to avoid unique constraint collision on `name`
    const tempName = branch.name + ' [TEMP-' + Date.now() + ']';
    const newBranch = await prisma.branch.create({
      data: {
        id: newId,
        name: tempName,
        city: branch.city,
        address: branch.address,
        streetAddress: branch.streetAddress,
        postalCode: branch.postalCode,
        region: branch.region,
        country: branch.country,
        ghanaPostGpsCode: branch.ghanaPostGpsCode,
        contactPhone: branch.contactPhone,
        operatingHours: branch.operatingHours,
        active: branch.active,
      },
    });

    // Re-assign all relations from old branch id to new branch id
    await prisma.vehicle.updateMany({
      where: { branchId: branch.id },
      data: { branchId: newId },
    });

    await prisma.user.updateMany({
      where: { branchId: branch.id },
      data: { branchId: newId },
    });

    await prisma.geofence.updateMany({
      where: { branchId: branch.id },
      data: { branchId: newId },
    });

    await prisma.booking.updateMany({
      where: { pickupBranchId: branch.id },
      data: { pickupBranchId: newId },
    });

    await prisma.booking.updateMany({
      where: { dropoffBranchId: branch.id },
      data: { dropoffBranchId: newId },
    });

    // Delete old branch now that relations are moved
    await prisma.branch.delete({
      where: { id: branch.id },
    });

    // Update new branch to have the correct original name
    await prisma.branch.update({
      where: { id: newId },
      data: {
        name: branch.name,
      },
    });

    console.log(`Successfully migrated branch "${branch.name}" to ID "${newId}".`);
  }

  console.log('All branch IDs successfully migrated!');
}

updateBranchIds()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
