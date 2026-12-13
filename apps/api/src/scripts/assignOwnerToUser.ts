import { connectDatabase, disconnectDatabase } from '../config/db';
import { env } from '../config/env';
import { ClothingItemModel } from '../models/clothingItem.model';
import { MediaAssetModel } from '../models/mediaAsset.model';
import { OutfitModel } from '../models/outfit.model';
import { UserModel } from '../models/user.model';
import { WardrobeGapReportModel } from '../models/wardrobeGapReport.model';
import { WearLogModel } from '../models/wearLog.model';

async function main() {
  const rawEmail = process.argv[2] ?? 'itsme484714@gmail.com';
  const email = rawEmail.trim().toLowerCase();

  await connectDatabase(env.MONGODB_URI);

  try {
    const user = await UserModel.findOne({ email }).lean();
    if (!user) {
      console.error(
        `User "${email}" not found in database. Sign up and verify OTP first, then re-run this script.`
      );
      process.exitCode = 1;
      return;
    }

    const targetOwnerId = String(user._id);
    const filter = { ownerId: { $ne: targetOwnerId } };
    const update = { $set: { ownerId: targetOwnerId } };

    const [itemsRes, mediaRes, outfitsRes, wearLogsRes, gapReportsRes] =
      await Promise.all([
        ClothingItemModel.updateMany(filter, update),
        MediaAssetModel.updateMany(filter, update),
        OutfitModel.updateMany(filter, update),
        WearLogModel.updateMany(filter, update),
        WardrobeGapReportModel.updateMany(filter, update),
      ]);

    console.log(`Assigned existing data to ${email} (ownerId: ${targetOwnerId}):`);
    console.log(`- ClothingItems updated:      ${itemsRes.modifiedCount}`);
    console.log(`- MediaAssets updated:        ${mediaRes.modifiedCount}`);
    console.log(`- Outfits updated:            ${outfitsRes.modifiedCount}`);
    console.log(`- WearLogs updated:           ${wearLogsRes.modifiedCount}`);
    console.log(`- WardrobeGapReports updated: ${gapReportsRes.modifiedCount}`);
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err) => {
  console.error('Owner migration failed:', err);
  process.exit(1);
});

