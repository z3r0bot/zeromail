/**
 * User Model
 * Sequelize model for users table with proper types and validations
 */

import {
  DataTypes,
  Model,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
} from "sequelize";
import sequelize from "../config/database";

interface UserAttributes {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  salt: string;
  publicKey: string | null;
  encryptedPrivateKey: string | null;
  twofaEnabled: boolean;
  twofaSecret: string | null;
  twofaRecoveryCodes: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

class User extends Model<
  InferAttributes<User>,
  InferCreationAttributes<User>
> {
  declare id: CreationOptional<string>;
  declare username: string;
  declare email: string;
  declare passwordHash: string;
  declare salt: string;
  declare publicKey: CreationOptional<string | null>;
  declare encryptedPrivateKey: CreationOptional<string | null>;
  declare twofaEnabled: CreationOptional<boolean>;
  declare twofaSecret: CreationOptional<string | null>;
  declare twofaRecoveryCodes: CreationOptional<string | null>;
  declare isActive: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  // Instance methods
  toJSON() {
    const values = { ...this.get() };
    // Never expose password hash or salt
    delete (values as Partial<UserAttributes>).passwordHash;
    delete (values as Partial<UserAttributes>).salt;
    // Never expose 2FA secret unless needed
    delete (values as Partial<UserAttributes>).twofaSecret;
    delete (values as Partial<UserAttributes>).twofaRecoveryCodes;
    return values;
  }
}

User.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    username: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
      validate: {
        len: [3, 50],
        isAlphanumeric: true,
      },
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true,
        len: [5, 255],
      },
    },
    passwordHash: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: "password_hash",
    },
    salt: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    publicKey: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "public_key",
    },
    encryptedPrivateKey: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "encrypted_private_key",
    },
    twofaEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "twofa_enabled",
    },
    twofaSecret: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "twofa_secret",
    },
    twofaRecoveryCodes: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "twofa_recovery_codes",
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: "is_active",
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: "created_at",
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: "updated_at",
    },
  },
  {
    sequelize,
    modelName: "User",
    tableName: "users",
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ["email"] },
      { unique: true, fields: ["username"] },
      { fields: ["created_at"] },
    ],
  }
);

export default User;
