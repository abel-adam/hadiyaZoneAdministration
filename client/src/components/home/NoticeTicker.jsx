// client/src/components/home/NoticeTicker.jsx
import React from "react";
import { Link } from "react-router-dom";

export const NoticeTicker = ({ announcements = [] }) => {
  const count = Array.isArray(announcements) ? announcements.length : 0;

  if (!announcements || count === 0) {
    return null;
  }

  const renderNoticeSet = (prefix) =>
    announcements.map((item, idx) => {
      const isBid = item?.announcement_kind === "PROCUREMENT_BID";
      const targetUrl = isBid
        ? `/procurement?bid=${encodeURIComponent(item?.slug || item?.bid_reference || item?.id)}`
        : item?.slug
          ? `/news/${item.slug}`
          : "/procurement";

      return (
        <Link
          key={`${prefix}-${item?.id || idx}`}
          to={targetUrl}
          className="inline-flex shrink-0 items-center gap-3 pr-10 text-sm text-white hover:text-[#FDE68A] transition"
        >
          <span className="font-semibold hover:underline">{item?.title}</span>
          {item?.summary && (
            <span className="text-xs text-stone-200 font-normal">
              — {item.summary}
            </span>
          )}
          <span className="text-[#E5A124] pl-4" aria-hidden="true">
            •
          </span>
        </Link>
      );
    });

  return (
    <aside
      aria-label="Official Government Announcements"
      className="group relative z-20 w-full border-y border-[#E5A124] bg-[#971A28] text-white overflow-hidden"
    >
      <div className="mx-auto flex min-h-[46px] max-w-[1380px] items-center overflow-hidden px-4 py-2 sm:px-6">
        <div className="w-full overflow-hidden">
          <div className="animate-hadiya-marquee items-center whitespace-nowrap">
            <div className="flex items-center">{renderNoticeSet("a")}</div>
            <div className="flex items-center" aria-hidden="true">
              {renderNoticeSet("b")}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default NoticeTicker;
