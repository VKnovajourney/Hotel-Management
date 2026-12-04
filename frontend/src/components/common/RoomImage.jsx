import { useState } from "react";
import { FaBed } from "react-icons/fa";

function RoomImage({ src, alt, roomType }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="room-image-wrap">
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          className="room-image"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <span>
          <FaBed /> {roomType}
        </span>
      )}
    </div>
  );
}

export default RoomImage;
