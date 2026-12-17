// src/models/User.js
const mongoose = require('mongoose');

// Generate unique account number (12 digits)
const generateAccountNumber = () => {
  const timestamp = Date.now().toString().slice(-8);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `${timestamp}${random}`;
};

const MarketSettingsOverrideSchema = new mongoose.Schema(
  {
    todaysReturnPercent: { type: Number, default: null },
    marketStatus: { type: String, enum: ['open', 'closed', null], default: null },
    marketMessage: { type: String, default: null, maxlength: 160 },
    watchlistChanges: [{
      symbol: { type: String, uppercase: true, trim: true },
      changePercent: { type: Number, min: -99.99, max: 100 },
    }],
  },
  { _id: false }
);

const UserSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true
    },

    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 8,
      select: false // prevents password from being returned
    },

    phone: {
      type: String,
      default: null
    },

    avatarUrl: {
      type: String,
      default: null
    },

    dateOfBirth: {
      type: Date,
      default: null
    },

    balance: {
      type: Number,
      default: 0
    },

    taxEstimateAmount: {
      type: Number,
      min: 0,
      max: 100000000,
      default: null
    },

    // Bank account identifiers
    accountNumber: {
      type: String,
      unique: true,
      sparse: true,
    },

    routingNumber: {
      type: String,
      default: '026009593', // Aurora Bank's routing number
    },

    // Email verification
    isVerified: {
      type: Boolean,
      default: false
    },
    verificationToken: {
      type: String,
      default: null
    },
    verificationExpires: {
      type: Date,
      default: null
    },

    // Password reset
    passwordResetToken: {
      type: String,
      default: null
    },
    passwordResetExpires: {
      type: Date,
      default: null
    },

    // Two-factor authentication (TOTP)
    mfaEnabled: {
      type: Boolean,
      default: false
    },
    mfaSecret: {
      type: String,
      default: null,
      select: false
    },

    // Role-based access control
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user'
    },
    isLocked: {
      type: Boolean,
      default: false
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'declined'],
      default: 'approved'
    },

    // For refresh token login systems
    refreshToken: {
      type: String,
      default: null
    },

    // Example field for transaction history or multiple accounts
    accounts: [
      {
        accountType: { type: String, default: 'checking' },
        accountNumber: { type: String },
        balance: { type: Number, default: 0 }
      }
    ],

    // Credit card info
    creditAvailable: {
      type: Number,
      default: 15000
    },
    creditCardLastFour: {
      type: String,
      default: '4829'
    },

    // Savings goals
    savingsPercentage: {
      type: Number,
      default: 68,
      min: 0,
      max: 100
    },
    savingsCurrent: {
      type: Number,
      default: 34200
    },
    savingsTarget: {
      type: Number,
      default: 50000
    },

    // Payment info
    nextPaymentAmount: {
      type: Number,
      default: 1247
    },
    paymentDueDate: {
      type: String,
      default: 'Feb 15'
    },
    daysUntilPayment: {
      type: Number,
      default: 11
    },

    // Investment info
    investmentReturn: {
      type: Number,
      default: 4821
    },
    investmentReturnPercent: {
      type: Number,
      default: 12.5
    },

    // Optional admin-set override for this user's "today's return" on the
    // stock market page. When null (the default), the return is calculated
    // automatically from this user's actual submitted paper trades ×
    // MarketSettings.todaysReturnPercent (see routes/market.js /overview).
    // When an admin sets this to a number, that dollar figure is shown
    // instead, with its % derived live from what this user currently has
    // on trade — so it's always in sync with real trade activity rather
    // than a percentage frozen at the moment the admin saved it.
    todaysReturnOverride: {
      type: Number,
      default: null
    },

    marketSettingsOverride: {
      type: MarketSettingsOverrideSchema,
      default: () => ({}),
    },

    // Admin messages/notifications for users
    messages: [
      {
        message: {
          type: String,
          required: true
        },
        sender: {
          type: String,
          default: 'Admin'
        },
        createdAt: {
          type: Date,
          default: Date.now
        },
        read: {
          type: Boolean,
          default: false
        }
      }
    ]
  },
  { timestamps: true }
);

// Pre-save hook to generate account number
UserSchema.pre('save', async function() {
  if (!this.accountNumber) {
    let accountNumber;
    let isUnique = false;

    // Keep generating until we get a unique number
    while (!isUnique) {
      accountNumber = generateAccountNumber();
      const existing = await mongoose.model('User').findOne({ accountNumber });
      if (!existing) {
        isUnique = true;
      }
    }

    this.accountNumber = accountNumber;
  }
});

module.exports = mongoose.model('User', UserSchema);