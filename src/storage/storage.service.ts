import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface StoredFile {
  key: string;
  url: string;
  provider: "mock" | "supabase";
}

@Injectable()
export class StorageService {
  constructor(private readonly config: ConfigService) {}

  async createSignedUploadUrl(key: string): Promise<StoredFile> {
    const provider = this.config.get<string>("STORAGE_PROVIDER", "mock") as "mock" | "supabase";

    if (provider === "supabase" && this.config.get("SUPABASE_URL")) {
      return {
        key,
        provider,
        url: `${this.config.get("SUPABASE_URL")}/storage/v1/object/${this.config.get("SUPABASE_STORAGE_BUCKET")}/${key}`
      };
    }

    return {
      key,
      provider: "mock",
      url: `mock://storage/${key}`
    };
  }
}
