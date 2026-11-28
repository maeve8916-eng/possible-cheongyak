import Link from "next/link";

export default function ChatPage() {
  return (
    <main className="page w-720" style={{ paddingTop: 96 }}>
      <h1 className="title">AI 선호 대화는 다음 단계에서 열려요</h1>
      <p className="lead">통근 시간, 주거비, 집 크기 같은 선호를 대화로 알려주시면 지원 가능한 공고를 원하는 순서로 정렬해 드릴 거예요.</p>
      <Link href="/announcements?mine=1" className="btn btn-primary">지원 가능한 공고 보기</Link>
    </main>
  );
}
