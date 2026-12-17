const bcrypt = require('bcrypt');
const { prisma, disconnectDatabase } = require('../src/config/db');

const SALT_ROUNDS = 12;

async function seed() {
  console.log('Seeding Multi-Asset Portfolio & SIP Tracker database...');

  const defaultAdvisorPassword = process.env.SEED_ADVISOR_PASSWORD || 'Advisor@2026!';
  const [ananyaHash, vikramHash] = await Promise.all([
    bcrypt.hash(defaultAdvisorPassword, SALT_ROUNDS),
    bcrypt.hash(defaultAdvisorPassword, SALT_ROUNDS),
  ]);

  await prisma.$transaction(async (tx) => {
    await tx.portfolioSnapshot.deleteMany();
    await tx.sIPPlan.deleteMany();
    await tx.transaction.deleteMany();
    await tx.investment.deleteMany();
    await tx.assetPrice.deleteMany();
    await tx.client.deleteMany();
    await tx.asset.deleteMany();
    await tx.user.deleteMany();

    const advisorAnanya = await tx.user.create({
      data: {
        name: 'Ananya Sharma',
        email: 'ananya.sharma@wealthbridge.in',
        passwordHash: ananyaHash,
      },
    });

    const advisorVikram = await tx.user.create({
      data: {
        name: 'Vikram Mehta',
        email: 'vikram.mehta@apexadvisors.in',
        passwordHash: vikramHash,
      },
    });

    const ppfasAsset = await tx.asset.create({
      data: {
        name: 'Parag Parikh Flexi Cap Fund',
        category: 'EQUITY',
        assetType: 'Flexi Cap Mutual Fund',
      },
    });

    const niftyEtfAsset = await tx.asset.create({
      data: {
        name: 'Nippon India Nifty 50 BeES',
        category: 'EQUITY',
        assetType: 'Equity ETF',
      },
    });

    const hdfcMidCapAsset = await tx.asset.create({
      data: {
        name: 'HDFC Mid-Cap Opportunities Fund',
        category: 'EQUITY',
        assetType: 'Mid Cap Mutual Fund',
      },
    });

    const hdfcBondAsset = await tx.asset.create({
      data: {
        name: 'HDFC Corporate Bond Fund',
        category: 'DEBT',
        assetType: 'Corporate Bond Fund',
      },
    });

    const iciciShortDebtAsset = await tx.asset.create({
      data: {
        name: 'ICICI Prudential Short Term Fund',
        category: 'DEBT',
        assetType: 'Short Duration Debt Fund',
      },
    });

    const utiNiftyAsset = await tx.asset.create({
      data: {
        name: 'UTI Nifty 50 Index Fund',
        category: 'EQUITY',
        assetType: 'Index Mutual Fund',
      },
    });

    await tx.assetPrice.createMany({
      data: [
        { assetId: ppfasAsset.id, price: '78.4200', priceDate: new Date('2026-08-05') },
        { assetId: ppfasAsset.id, price: '80.1500', priceDate: new Date('2026-10-05') },
        { assetId: ppfasAsset.id, price: '83.6400', priceDate: new Date('2026-12-15') },

        { assetId: niftyEtfAsset.id, price: '264.5000', priceDate: new Date('2026-09-10') },
        { assetId: niftyEtfAsset.id, price: '275.8000', priceDate: new Date('2026-12-15') },

        { assetId: hdfcMidCapAsset.id, price: '182.3000', priceDate: new Date('2026-09-01') },
        { assetId: hdfcMidCapAsset.id, price: '191.7500', priceDate: new Date('2026-12-15') },

        { assetId: hdfcBondAsset.id, price: '30.8500', priceDate: new Date('2026-09-01') },
        { assetId: hdfcBondAsset.id, price: '31.4200', priceDate: new Date('2026-12-15') },

        { assetId: iciciShortDebtAsset.id, price: '56.1000', priceDate: new Date('2026-09-15') },
        { assetId: iciciShortDebtAsset.id, price: '57.2800', priceDate: new Date('2026-12-15') },

        { assetId: utiNiftyAsset.id, price: '100.0000', priceDate: new Date('2024-12-15') },
        { assetId: utiNiftyAsset.id, price: '127.5000', priceDate: new Date('2026-10-01') },
        { assetId: utiNiftyAsset.id, price: '129.8000', priceDate: new Date('2026-11-01') },
        { assetId: utiNiftyAsset.id, price: '132.2500', priceDate: new Date('2026-12-15') },
      ],
    });

    const clientRohan = await tx.client.create({
      data: {
        advisorId: advisorAnanya.id,
        name: 'Rohan Verma',
        email: 'rohan.verma@example.com',
        phone: '+91-9820112233',
        dateOfBirth: new Date('1989-04-12'),
      },
    });

    const clientMeera = await tx.client.create({
      data: {
        advisorId: advisorAnanya.id,
        name: 'Meera Nair',
        email: 'meera.nair@example.com',
        phone: '+91-9845098765',
        dateOfBirth: new Date('1992-11-23'),
      },
    });

    const clientAarav = await tx.client.create({
      data: {
        advisorId: advisorAnanya.id,
        name: 'Aarav Shah',
        email: 'aarav.shah@example.com',
        phone: '+91-9811223344',
        dateOfBirth: new Date('1991-06-18'),
      },
    });

    const clientKabir = await tx.client.create({
      data: {
        advisorId: advisorVikram.id,
        name: 'Kabir Malhotra',
        email: 'kabir.malhotra@example.com',
        phone: '+91-9811223344',
        dateOfBirth: new Date('1985-07-08'),
      },
    });

    const rohanEquityInv = await tx.investment.create({
      data: {
        clientId: clientRohan.id,
        assetId: ppfasAsset.id,
        investmentName: 'Parag Parikh Flexi Cap - Regular Growth',
        folioNumber: 'PPFAS-884120',
        planType: 'REGULAR',
        trailCommissionRate: 0.85,
      },
    });

    const rohanDebtInv = await tx.investment.create({
      data: {
        clientId: clientRohan.id,
        assetId: hdfcBondAsset.id,
        investmentName: 'HDFC Corporate Bond - Regular Growth',
        folioNumber: 'HDFC-339104',
        planType: 'REGULAR',
        trailCommissionRate: 0.4,
      },
    });

    const meeraEquityInv = await tx.investment.create({
      data: {
        clientId: clientMeera.id,
        assetId: niftyEtfAsset.id,
        investmentName: 'Nifty 50 BeES Core ETF',
        folioNumber: 'DEMAT-510291',
        planType: 'DIRECT',
        trailCommissionRate: 0,
      },
    });

    const meeraDebtInv = await tx.investment.create({
      data: {
        clientId: clientMeera.id,
        assetId: iciciShortDebtAsset.id,
        investmentName: 'ICICI Short Term Debt Reserve',
        folioNumber: 'ICICI-772019',
        planType: 'DIRECT',
        trailCommissionRate: 0,
      },
    });

    const aaravEquityInv = await tx.investment.create({
      data: {
        clientId: clientAarav.id,
        assetId: utiNiftyAsset.id,
        investmentName: 'UTI Nifty 50 Index Fund - Direct Growth',
        folioNumber: 'UTI-642190',
        planType: 'DIRECT',
        trailCommissionRate: 0,
      },
    });

    const kabirEquityInv = await tx.investment.create({
      data: {
        clientId: clientKabir.id,
        assetId: hdfcMidCapAsset.id,
        investmentName: 'HDFC Mid-Cap Opportunities - Direct Growth',
        folioNumber: 'HDFC-994012',
        planType: 'DIRECT',
        trailCommissionRate: 0,
      },
    });

    await tx.transaction.createMany({
      data: [
        {
          investmentId: rohanEquityInv.id,
          transactionType: 'PURCHASE',
          amount: '100000.00',
          units: '1275.184902',
          transactionDate: new Date('2026-08-05T10:30:00Z'),
          pricePerUnit: '78.4200',
        },
        {
          investmentId: rohanEquityInv.id,
          transactionType: 'SIP',
          amount: '15000.00',
          units: '189.155107',
          transactionDate: new Date('2026-09-05T10:30:00Z'),
          pricePerUnit: '79.3000',
        },
        {
          investmentId: rohanEquityInv.id,
          transactionType: 'SIP',
          amount: '15000.00',
          units: '187.149095',
          transactionDate: new Date('2026-10-05T10:30:00Z'),
          pricePerUnit: '80.1500',
        },
        {
          investmentId: rohanEquityInv.id,
          transactionType: 'SIP',
          amount: '15000.00',
          units: '183.150183',
          transactionDate: new Date('2026-11-05T10:30:00Z'),
          pricePerUnit: '81.9000',
        },
        {
          investmentId: rohanEquityInv.id,
          transactionType: 'REDEMPTION',
          amount: '20000.00',
          units: '240.384615',
          transactionDate: new Date('2026-12-01T10:30:00Z'),
          pricePerUnit: '83.2000',
        },
        {
          investmentId: rohanDebtInv.id,
          transactionType: 'PURCHASE',
          amount: '150000.00',
          units: '4862.236629',
          transactionDate: new Date('2026-09-01T09:00:00Z'),
          pricePerUnit: '30.8500',
        },
        {
          investmentId: rohanDebtInv.id,
          transactionType: 'SIP',
          amount: '10000.00',
          units: '321.543408',
          transactionDate: new Date('2026-10-10T09:00:00Z'),
          pricePerUnit: '31.1000',
        },
        {
          investmentId: rohanDebtInv.id,
          transactionType: 'SIP',
          amount: '10000.00',
          units: '319.693095',
          transactionDate: new Date('2026-11-10T09:00:00Z'),
          pricePerUnit: '31.2800',
        },
        {
          investmentId: meeraEquityInv.id,
          transactionType: 'PURCHASE',
          amount: '75000.00',
          units: '283.553875',
          transactionDate: new Date('2026-09-10T11:15:00Z'),
          pricePerUnit: '264.5000',
        },
        {
          investmentId: meeraDebtInv.id,
          transactionType: 'SIP',
          amount: '12500.00',
          units: '222.816399',
          transactionDate: new Date('2026-09-15T08:45:00Z'),
          pricePerUnit: '56.1000',
        },
        {
          investmentId: meeraDebtInv.id,
          transactionType: 'SIP',
          amount: '12500.00',
          units: '221.043324',
          transactionDate: new Date('2026-10-15T08:45:00Z'),
          pricePerUnit: '56.5500',
        },
        {
          investmentId: kabirEquityInv.id,
          transactionType: 'PURCHASE',
          amount: '200000.00',
          units: '1097.092704',
          transactionDate: new Date('2026-09-01T10:00:00Z'),
          pricePerUnit: '182.3000',
        },
        {
          investmentId: kabirEquityInv.id,
          transactionType: 'SIP',
          amount: '25000.00',
          units: '133.404482',
          transactionDate: new Date('2026-10-01T10:00:00Z'),
          pricePerUnit: '187.4000',
        },
        {
          investmentId: aaravEquityInv.id,
          transactionType: 'PURCHASE',
          amount: '200000.00',
          units: '2000.000000',
          transactionDate: new Date('2024-12-15T10:00:00Z'),
          pricePerUnit: '100.0000',
        },
      ],
    });

    await tx.sIPPlan.createMany({
      data: [
        {
          clientId: clientRohan.id,
          investmentId: rohanEquityInv.id,
          installmentAmount: '15000.00',
          frequency: 'MONTHLY',
          startDate: new Date('2026-08-05'),
          status: 'ACTIVE',
        },
        {
          clientId: clientRohan.id,
          investmentId: rohanDebtInv.id,
          installmentAmount: '10000.00',
          frequency: 'MONTHLY',
          startDate: new Date('2026-10-10'),
          status: 'ACTIVE',
        },
        {
          clientId: clientMeera.id,
          investmentId: meeraDebtInv.id,
          installmentAmount: '12500.00',
          frequency: 'MONTHLY',
          startDate: new Date('2026-09-15'),
          endDate: new Date('2027-09-15'),
          status: 'PAUSED',
        },
        {
          clientId: clientKabir.id,
          investmentId: kabirEquityInv.id,
          installmentAmount: '25000.00',
          frequency: 'MONTHLY',
          startDate: new Date('2026-10-01'),
          status: 'ACTIVE',
        },
      ],
    });

    await tx.portfolioSnapshot.createMany({
      data: [
        { clientId: clientRohan.id, portfolioValue: '268500.00', snapshotDate: new Date('2026-10-01') },
        { clientId: clientRohan.id, portfolioValue: '295400.00', snapshotDate: new Date('2026-11-01') },
        { clientId: clientRohan.id, portfolioValue: '306454.50', snapshotDate: new Date('2026-12-15') },
        { clientId: clientMeera.id, portfolioValue: '99850.00', snapshotDate: new Date('2026-11-01') },
        { clientId: clientMeera.id, portfolioValue: '103645.20', snapshotDate: new Date('2026-12-15') },
        { clientId: clientAarav.id, portfolioValue: '255000.00', snapshotDate: new Date('2026-10-01') },
        { clientId: clientAarav.id, portfolioValue: '259600.00', snapshotDate: new Date('2026-11-01') },
        { clientId: clientAarav.id, portfolioValue: '264500.00', snapshotDate: new Date('2026-12-15') },
        { clientId: clientKabir.id, portfolioValue: '235947.50', snapshotDate: new Date('2026-12-15') },
      ],
    });
  });

  console.log('Database seeded successfully with advisors, clients, assets, investments, transactions, SIP plans, prices, and snapshots.');
}

if (require.main === module) {
  seed()
    .catch((error) => {
      console.error('Database seed failed:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await disconnectDatabase();
    });
}

module.exports = { seed };
