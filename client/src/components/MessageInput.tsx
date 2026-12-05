import React, { useState } from "react";
import type { MessageInputProps } from "./types";

const MessageInput = ({ onSend }: MessageInputProps) => {
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState("");
  const [isDisabled, setIsDisabled] = useState(false);

  function handleUsername(event: React.ChangeEvent<HTMLInputElement>) {
    setUsername(event.target.value);
  }

  function handleMessage(event: React.ChangeEvent<HTMLInputElement>) {
    setMessage(event.target.value);
  }

  function processInput() {
    if (!username.trim() || !message.trim()) return;

    const onSendx = onSend(username.trim(), message.trim());
    if (onSendx!) {
      setMessage("");
      setIsDisabled(true);
      console.log(onSendx);
    }
    else{
      console.log("Message not sent!");
    }
  }

  return (
    <div className="messageInput">
      <input
        id="username"
        value={username}
        onChange={handleUsername}
        name="username"
        type="text"
        disabled={isDisabled}
        className="inputBox"
        placeholder="username"
      />
      <input
        id="message"
        value={message}
        onChange={handleMessage}
        name="message"
        type="text"
        className="inputBox"
        placeholder="message"
      />
      <button className="sendButton" onClick={processInput}>
        Send
      </button>
    </div>
  );
};

export default MessageInput;
