// Loads and validates the environment variables on startup: the server does not start with a bad configuration
import joi from "joi";
import "dotenv/config";

export type NodeEnv = "development" | "production" | "test";

// Object storage of the videos (Supabase Storage S3 API, AWS S3, MinIO...). Optional
export interface S3Config {
    endpoint: string;
    region: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
    forcePathStyle: boolean;
}

export interface EnvironmentVars {
    NODE_ENV: NodeEnv;
    PORT: number;
    DB_HOST: string;
    DB_PORT: number;
    DB_USER: string;
    DB_PASSWORD: string;
    DB_NAME: string;
    JWT_SECRET: string;
    CORS_ORIGINS: string[];
    TRUST_PROXY: number;
    API_DOCS_ENABLED: boolean;
    S3?: S3Config; // undefined: the video storage is disabled (video endpoints answer 503)
}

// Required together to enable the video storage
const S3_REQUIRED = ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"] as const;

const envSchema = joi.object({
    NODE_ENV: joi.string().valid("development", "production", "test").default("development"),
    PORT: joi.number().required(),
    DB_HOST: joi.string().required(),
    DB_PORT: joi.number().default(5432),
    DB_USER: joi.string().required(),
    DB_PASSWORD: joi.string().allow("").default(""),
    DB_NAME: joi.string().required(),
    // JWT signing key: required and with a minimum length to avoid weak keys
    JWT_SECRET: joi.string().min(32).required().messages({
        "string.min": "JWT_SECRET debe tener al menos 32 caracteres",
        "any.required": "JWT_SECRET es obligatorio",
    }),
    // Allowed origins separated by commas (e.g. "http://localhost:4200,https://app.example.com")
    CORS_ORIGINS: joi.string().allow("").default(""),
    // Number of reverse proxies in front of the API (0 = direct connection)
    TRUST_PROXY: joi.number().integer().min(0).default(0),
    // Publishes the Swagger documentation at /api/docs
    API_DOCS_ENABLED: joi.boolean().default(true),
    // Video storage (all optional, but S3_REQUIRED go together). Supabase:
    // endpoint https://<project>.supabase.co/storage/v1/s3, region of the project, path style
    S3_ENDPOINT: joi.string().uri({ scheme: ["http", "https"] }).allow(""),
    S3_REGION: joi.string().allow("").default("us-east-1"),
    S3_BUCKET: joi.string().allow(""),
    S3_ACCESS_KEY_ID: joi.string().allow(""),
    S3_SECRET_ACCESS_KEY: joi.string().allow(""),
    S3_FORCE_PATH_STYLE: joi.boolean().default(true),
}).unknown(true); // Other environment variables are allowed

const loadEnvVars = (): EnvironmentVars => {
    const { error, value } = envSchema.validate(process.env);
    if (error) {
        throw new Error(error.message);
    }
    const s3Present = S3_REQUIRED.filter(name => value[name]);
    if (s3Present.length > 0 && s3Present.length < S3_REQUIRED.length) {
        const missing = S3_REQUIRED.filter(name => !value[name]);
        throw new Error(`Configuración S3 incompleta: faltan ${missing.join(", ")}`);
    }
    return {
        NODE_ENV: value.NODE_ENV,
        PORT: value.PORT,
        DB_HOST: value.DB_HOST,
        DB_PORT: value.DB_PORT,
        DB_USER: value.DB_USER,
        DB_PASSWORD: value.DB_PASSWORD,
        DB_NAME: value.DB_NAME,
        JWT_SECRET: value.JWT_SECRET,
        CORS_ORIGINS: String(value.CORS_ORIGINS)
            .split(",")
            .map((origin: string) => origin.trim())
            .filter((origin: string) => origin.length > 0),
        TRUST_PROXY: value.TRUST_PROXY,
        API_DOCS_ENABLED: value.API_DOCS_ENABLED,
        ...(s3Present.length === S3_REQUIRED.length && {
            S3: {
                endpoint: value.S3_ENDPOINT,
                region: value.S3_REGION || "us-east-1",
                bucket: value.S3_BUCKET,
                accessKeyId: value.S3_ACCESS_KEY_ID,
                secretAccessKey: value.S3_SECRET_ACCESS_KEY,
                forcePathStyle: value.S3_FORCE_PATH_STYLE,
            },
        }),
    };
};

const envs = loadEnvVars();
export default envs;
