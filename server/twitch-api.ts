interface TwitchAppToken {
  access_token: string;
  expires_in: number;
  token_type: string;
}

interface TwitchStreamData {
  id: string;
  user_id: string;
  user_login: string;
  user_name: string;
  game_id: string;
  game_name: string;
  type: string;
  title: string;
  viewer_count: number;
  started_at: string;
  language: string;
  thumbnail_url: string;
  tag_ids: string[];
  tags: string[];
  is_mature: boolean;
}

interface TwitchUserData {
  id: string;
  login: string;
  display_name: string;
  type: string;
  broadcaster_type: string;
  description: string;
  profile_image_url: string;
  offline_image_url: string;
  created_at: string;
}

export interface StreamMetadata {
  isLive: boolean;
  channelName: string;
  streamTitle: string | null;
  gameName: string | null;
  gameId: string | null;
  viewerCount: number;
  startedAt: string | null;
  language: string | null;
  tags: string[];
  isMature: boolean;
  broadcasterId: string | null;
  broadcasterDescription: string | null;
  profileImageUrl: string | null;
}

class TwitchApiService {
  private clientId: string | null = null;
  private clientSecret: string | null = null;
  private appToken: string | null = null;
  private tokenExpiry: number = 0;

  initialize(clientId: string, clientSecret: string) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.appToken = null;
    this.tokenExpiry = 0;
  }

  isConfigured(): boolean {
    return !!(this.clientId && this.clientSecret);
  }

  private async getAppToken(): Promise<string> {
    if (this.appToken && Date.now() < this.tokenExpiry) {
      return this.appToken;
    }

    if (!this.clientId || !this.clientSecret) {
      throw new Error("Twitch API credentials not configured");
    }

    const response = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        grant_type: "client_credentials",
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get Twitch app token: ${error}`);
    }

    const data: TwitchAppToken = await response.json();
    this.appToken = data.access_token;
    this.tokenExpiry = Date.now() + (data.expires_in - 300) * 1000;
    
    return this.appToken;
  }

  async getStreamMetadata(channelName: string): Promise<StreamMetadata> {
    const cleanChannel = channelName.replace(/^#/, "").toLowerCase();
    
    const defaultResult: StreamMetadata = {
      isLive: false,
      channelName: cleanChannel,
      streamTitle: null,
      gameName: null,
      gameId: null,
      viewerCount: 0,
      startedAt: null,
      language: null,
      tags: [],
      isMature: false,
      broadcasterId: null,
      broadcasterDescription: null,
      profileImageUrl: null,
    };

    if (!this.isConfigured()) {
      console.log("[TwitchAPI] Not configured, returning default metadata");
      throw new Error("Twitch API not configured. Set TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET.");
    }

    const token = await this.getAppToken();
    
    const userResponse = await fetch(
      `https://api.twitch.tv/helix/users?login=${encodeURIComponent(cleanChannel)}`,
      {
        headers: {
          "Authorization": `Bearer ${token}`,
          "Client-Id": this.clientId!,
        },
      }
    );

    if (!userResponse.ok) {
      const errorText = await userResponse.text();
      throw new Error(`Failed to fetch user data from Twitch: ${userResponse.status} ${errorText}`);
    }

    const userData = await userResponse.json();
    const user: TwitchUserData | undefined = userData.data?.[0];

    if (!user) {
      throw new Error(`Channel "${cleanChannel}" not found on Twitch`);
    }

    defaultResult.broadcasterId = user.id;
    defaultResult.broadcasterDescription = user.description;
    defaultResult.profileImageUrl = user.profile_image_url;

    const streamResponse = await fetch(
      `https://api.twitch.tv/helix/streams?user_login=${encodeURIComponent(cleanChannel)}`,
      {
        headers: {
          "Authorization": `Bearer ${token}`,
          "Client-Id": this.clientId!,
        },
      }
    );

    if (!streamResponse.ok) {
      const errorText = await streamResponse.text();
      throw new Error(`Failed to fetch stream data from Twitch: ${streamResponse.status} ${errorText}`);
    }

    const streamData = await streamResponse.json();
    const stream: TwitchStreamData | undefined = streamData.data?.[0];

    if (!stream) {
      console.log(`[TwitchAPI] ${cleanChannel} is not live, returning offline status`);
      return defaultResult;
    }

    return {
      isLive: true,
      channelName: stream.user_login,
      streamTitle: stream.title,
      gameName: stream.game_name,
      gameId: stream.game_id,
      viewerCount: stream.viewer_count,
      startedAt: stream.started_at,
      language: stream.language,
      tags: stream.tags || [],
      isMature: stream.is_mature,
      broadcasterId: user.id,
      broadcasterDescription: user.description,
      profileImageUrl: user.profile_image_url,
    };
  }

  async refreshStreamContext(channelName: string): Promise<StreamMetadata> {
    return this.getStreamMetadata(channelName);
  }
}

export const twitchApi = new TwitchApiService();
