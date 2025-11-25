import { useState } from "react";
import { AccountCredentials, type TwitchAccount } from "../AccountCredentials";

// todo: remove mock functionality
const initialAccount: TwitchAccount = {
  id: "1",
  botName: "Pedro",
  username: "soy_llm_bot",
  oauthToken: "oauth:abc123xyz789",
  isConnected: true,
};

export default function AccountCredentialsExample() {
  const [account, setAccount] = useState(initialAccount);

  return (
    <div className="w-96">
      <AccountCredentials
        account={account}
        onChange={setAccount}
        onTest={() => console.log("Testing connection...")}
        onSave={() => console.log("Saving:", account)}
      />
    </div>
  );
}
